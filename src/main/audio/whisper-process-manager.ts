/**
 * Whisper Process Manager.
 *
 * Manages the Python sidecar process running Faster Whisper.
 * Handles lifecycle: start, stop, restart, health checks, crash recovery.
 * No orphaned processes — cleanup is guaranteed.
 */

import { spawn, type ChildProcess } from 'child_process';
import type {
  WhisperConfig,
  WhisperProcessInfo,
  WhisperProcessState,
} from '../../shared/types/audio.types';
import type { LoggerService } from '../services/logger.service';
import { BaseService } from '../services/base.service';
import { EventBus } from '../events/event-bus';

const SOURCE = 'WhisperProcessManager';

/** Health check interval (ms) */
const HEALTH_CHECK_INTERVAL = 10_000;

/** Maximum restart attempts before giving up */
const MAX_RESTART_ATTEMPTS = 3;

/** Time window for restart counting (ms) */
const RESTART_WINDOW_MS = 60_000;

export class WhisperProcessManager extends BaseService {
  private process: ChildProcess | null = null;
  private logger: LoggerService;
  private eventBus: EventBus;
  private config: WhisperConfig;

  /** State */
  private _state: WhisperProcessState = 'stopped';
  private _pid: number | null = null;
  private _startTime: number = 0;
  private _restartCount = 0;
  private _lastError: string | undefined;
  private _port: number | undefined;

  /** Health check timer */
  private healthTimer: ReturnType<typeof setInterval> | null = null;

  /** Restart tracking */
  private restartTimestamps: number[] = [];

  constructor(logger: LoggerService, eventBus: EventBus, config: WhisperConfig) {
    super(SOURCE);
    this.logger = logger;
    this.eventBus = eventBus;
    this.config = config;
  }

  // ─── Lifecycle ──────────────────────────────────────────────

  /**
   * Start the Whisper Python process.
   */
  async start(): Promise<void> {
    if (this._state === 'running' || this._state === 'starting') {
      this.logger.warn(SOURCE, 'Whisper process already running');
      return;
    }

    this._state = 'starting';
    this._lastError = undefined; // Avoid stale error text from a previous run
    this.emitStateChange();

    return new Promise((resolve, reject) => {
      // Settled guard — the promise must settle exactly once, no matter how many
      // of {stdout, exit, error, timeout, catch} fire afterwards.
      let settled = false;
      const settleResolve = (): void => {
        if (settled) return;
        settled = true;
        resolve();
      };
      const settleReject = (err: Error): void => {
        if (settled) return;
        settled = true;
        reject(err);
      };

      try {
        const pythonCmd = 'python';
        const args = [
          '-m',
          'whisper_server',
          '--model',
          this.config.model,
          '--language',
          this.config.language,
          '--device',
          this.config.device,
          '--compute-type',
          this.config.computeType,
          '--host',
          '127.0.0.1',
          '--port',
          '0', // Auto-assign port
        ];

        if (this.config.cpuThreads && this.config.cpuThreads > 0) {
          args.push('--threads', String(this.config.cpuThreads));
        }

        if (this.config.vadFilter) {
          args.push('--vad-filter');
        }

        this.process = spawn(pythonCmd, args, {
          stdio: ['pipe', 'pipe', 'pipe'],
          detached: false,
        });

        this._pid = this.process.pid ?? null;
        this._startTime = Date.now();
        this._restartCount++;

        this.logger.info(
          SOURCE,
          `Started Whisper process (PID: ${this._pid}, model: ${this.config.model})`,
        );

        // Handle stdout
        this.process.stdout?.on('data', (data: Buffer) => {
          const output = data.toString().trim();
          if (output.includes('Server started')) {
            this._state = 'running';
            this.emitStateChange();
            this.startHealthCheck();
            this.eventBus.emit('audio:whisper-started', {
              pid: this._pid ?? 0,
              model: this.config.model,
            });
            settleResolve();
          }
          if (output.includes('port:')) {
            const portMatch = output.match(/port:\s*(\d+)/);
            if (portMatch) this._port = parseInt(portMatch[1]!, 10);
          }
        });

        // Handle stderr
        this.process.stderr?.on('data', (data: Buffer) => {
          const output = data.toString().trim();
          if (
            output.includes('ERROR') ||
            output.includes('Traceback') ||
            output.includes('No module named') ||
            output.includes('ModuleNotFoundError')
          ) {
            this._lastError = output.slice(0, 500);
            this.logger.error(SOURCE, `Whisper stderr: ${output.slice(0, 200)}`);
          }
        });

        // Handle exit
        this.process.on('exit', (code, signal) => {
          const wasStarting = this._state === 'starting';
          this._state = 'stopped';
          this._pid = null;
          this.stopHealthCheck();
          this.emitStateChange();

          this.eventBus.emit('audio:whisper-stopped', {
            pid: this._pid ?? 0,
            reason: signal ?? `exit ${code}`,
          });

          // Fail fast: the sidecar exited before "Server started" and startup has
          // not settled yet — reject immediately instead of waiting for the 30s timeout.
          if (!settled && wasStarting) {
            const detail =
              this._lastError ?? `exit code ${code ?? `signal ${signal ?? 'unknown'}`}`;
            const msg = `Whisper sidecar failed to start: ${detail}. Ensure the whisper_server module is installed ('python -m whisper_server').`;
            this._state = 'error';
            this._lastError = msg;
            this.emitStateChange();
            settleReject(new Error(msg));
            return;
          }

          // Auto-restart on unexpected exit (runtime crash after successful startup)
          if (code !== 0 && code !== null) {
            this.handleCrash();
          }
        });

        // Handle error
        this.process.on('error', (err) => {
          this._state = 'error';
          this._lastError = err.message;
          this.emitStateChange();
          settleReject(err);
        });

        // Timeout — if process doesn't start in 30s, reject
        setTimeout(() => {
          if (this._state === 'starting') {
            this._state = 'error';
            this._lastError = 'Startup timeout (30s)';
            this.emitStateChange();
            this.stop();
            settleReject(new Error('Whisper process startup timeout'));
          }
        }, 30_000);
      } catch (err) {
        this._state = 'error';
        this._lastError = (err as Error).message;
        this.emitStateChange();
        settleReject(err as Error);
      }
    });
  }

  /**
   * Stop the Whisper process gracefully.
   */
  async stop(): Promise<void> {
    if (this._state === 'stopped') return;

    this.logger.info(SOURCE, `Stopping Whisper process (PID: ${this._pid})`);
    this.stopHealthCheck();

    if (this.process) {
      this.process.kill('SIGTERM');

      // Wait up to 5s for graceful exit
      await new Promise<void>((resolve) => {
        const timeout = setTimeout(() => {
          if (this.process) {
            this.process.kill('SIGKILL');
          }
          resolve();
        }, 5_000);

        this.process?.on('exit', () => {
          clearTimeout(timeout);
          resolve();
        });
      });

      this.process = null;
    }

    this._state = 'stopped';
    this._pid = null;
    this.emitStateChange();
  }

  /**
   * Restart the Whisper process.
   */
  async restart(): Promise<void> {
    this.logger.info(SOURCE, 'Restarting Whisper process');
    await this.stop();
    await this.start();
  }

  // ─── Health ─────────────────────────────────────────────────

  /**
   * Get current process info.
   */
  getInfo(): WhisperProcessInfo {
    return {
      pid: this._pid ?? 0,
      state: this._state,
      model: this.config.model,
      uptimeMs: this._pid ? Date.now() - this._startTime : 0,
      restartCount: this._restartCount,
      lastError: this._lastError,
      port: this._port,
    };
  }

  /**
   * Get the current state.
   */
  get state(): WhisperProcessState {
    return this._state;
  }

  /**
   * Get the current port.
   */
  get port(): number | undefined {
    return this._port;
  }

  /**
   * Check if the process is healthy.
   */
  isHealthy(): boolean {
    return this._state === 'running' && this._pid !== null;
  }

  // ─── Private ────────────────────────────────────────────────

  private handleCrash(): void {
    const now = Date.now();

    // Clean up old restart timestamps
    this.restartTimestamps = this.restartTimestamps.filter((ts) => now - ts < RESTART_WINDOW_MS);

    this.restartTimestamps.push(now);

    if (this.restartTimestamps.length >= MAX_RESTART_ATTEMPTS) {
      this._state = 'error';
      this._lastError = `Exceeded max restart attempts (${MAX_RESTART_ATTEMPTS})`;
      this.emitStateChange();
      this.logger.error(SOURCE, this._lastError);
      return;
    }

    this._state = 'restarting';
    this.emitStateChange();
    this.logger.warn(
      SOURCE,
      `Whisper crashed, restarting (attempt ${this.restartTimestamps.length}/${MAX_RESTART_ATTEMPTS})`,
    );

    // Delay restart
    setTimeout(() => {
      this.start().catch((err) => {
        this.logger.error(SOURCE, `Restart failed: ${err}`);
      });
    }, 2_000);
  }

  private startHealthCheck(): void {
    this.stopHealthCheck();
    this.healthTimer = setInterval(() => {
      if (this.process && this._pid) {
        // Check if process is still alive
        try {
          process.kill(this._pid, 0); // Signal 0 = existence check
        } catch {
          this.logger.warn(SOURCE, 'Health check failed — process not found');
          this._state = 'error';
          this._lastError = 'Process not found during health check';
          this.emitStateChange();
          this.handleCrash();
        }
      }
    }, HEALTH_CHECK_INTERVAL);
  }

  private stopHealthCheck(): void {
    if (this.healthTimer) {
      clearInterval(this.healthTimer);
      this.healthTimer = null;
    }
  }

  private emitStateChange(): void {
    try {
      this.eventBus.emit('audio:session-state-changed', {
        sessionId: 'whisper',
        state: this._state,
      });
    } catch {
      // Best-effort
    }
  }
}
