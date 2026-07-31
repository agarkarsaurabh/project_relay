/**
 * Transcription Manager.
 *
 * Central orchestrator for the Audio Pipeline.
 * Coordinates: capture → buffer → whisper → validation → transcript.
 * Provider-independent — only knows about TranscriptionEngine interface.
 *
 * Lifecycle:
 *   initialize() → start() → [feeding audio] → stop() → dispose()
 */

import type { AudioChunk, AudioSession } from '../../shared/types/audio.types';
import type { TranscriptSegment } from '../../shared/types/session.types';
import type { PromptEngine } from '../prompts/prompt-engine';
import type { EventBus } from '../events/event-bus';
import type { LoggerService } from '../services/logger.service';
import { BaseService } from '../services/base.service';
import { AudioBuffer } from './audio-buffer';
import { AudioCaptureService } from './audio-capture.service';
import { AudioSessionManager } from './audio-session-manager';
import { AudioMetricsService } from './audio-metrics.service';
import { AudioConfigurationService } from './audio-configuration.service';
import { TranscriptValidator } from './transcript-validator';
import { WhisperProcessManager } from './whisper-process-manager';
import { WhisperClient } from './whisper-client';
import { AudioDiagnostics } from './audio-diagnostics';

const SOURCE = 'TranscriptionManager';

export interface TranscriptionResult {
  success: boolean;
  segment?: TranscriptSegment;
  validated?: { valid: boolean; cleaned: string; reasons: string[] };
  error?: string;
}

export class TranscriptionManager extends BaseService {
  private logger: LoggerService;
  private eventBus: EventBus;

  /** Sub-services */
  public readonly configService: AudioConfigurationService;
  public readonly buffer: AudioBuffer;
  public readonly capture: AudioCaptureService;
  public readonly sessionManager: AudioSessionManager;
  public readonly metrics: AudioMetricsService;
  public readonly validator: TranscriptValidator;
  public readonly diagnostics: AudioDiagnostics;

  /** Whisper integration */
  private whisperManager: WhisperProcessManager | null = null;
  private whisperClient: WhisperClient | null = null;

  constructor(logger: LoggerService, eventBus: EventBus, _promptEngine?: PromptEngine) {
    super(SOURCE);
    this.logger = logger;
    this.eventBus = eventBus;

    // Initialize sub-services
    this.configService = new AudioConfigurationService(logger);
    this.buffer = new AudioBuffer();
    this.capture = new AudioCaptureService(logger, this.configService.getCaptureConfig());
    this.sessionManager = new AudioSessionManager(logger, eventBus);
    this.metrics = new AudioMetricsService();
    this.validator = new TranscriptValidator();
    this.diagnostics = new AudioDiagnostics(
      this.sessionManager,
      this.buffer,
      this.metrics,
      // Whisper manager placeholder — created on start
      {
        getInfo: () => ({ pid: 0, state: 'stopped', model: '', uptimeMs: 0, restartCount: 0 }),
      } as never,
    );
  }

  // ─── Lifecycle ──────────────────────────────────────────────

  /**
   * Initialize the transcription manager.
   */
  async initialize(): Promise<void> {
    await super.initialize();

    // Setup audio capture callback
    this.capture.beginCapture((chunk) => this.handleChunk(chunk));

    this.health = 'healthy';
  }

  /**
   * Start a transcription session.
   */
  async startSession(): Promise<AudioSession> {
    const captureConfig = this.configService.getCaptureConfig();

    // Start session
    const session = this.sessionManager.startSession(captureConfig);

    // Start Whisper process
    const whisperConfig = this.configService.getWhisperConfig();

    this.whisperManager = new WhisperProcessManager(this.logger, this.eventBus, whisperConfig);

    try {
      await this.whisperManager.start();
      this.whisperClient = new WhisperClient(this.logger, this.whisperManager.port ?? 8080);
      this.sessionManager.setState('listening');
      this.logger.info(SOURCE, `Session started: ${session.sessionId}`);
    } catch (error) {
      this.sessionManager.setState('error');
      this.logger.error(SOURCE, `Failed to start Whisper: ${error}`);
      throw error;
    }

    return session;
  }

  /**
   * Stop the current session.
   */
  async stopSession(): Promise<AudioSession | null> {
    // Flush remaining buffer
    if (this.buffer.length > 0) {
      await this.flushBuffer();
    }

    // Stop Whisper
    if (this.whisperManager) {
      await this.whisperManager.stop();
    }

    const ended = this.sessionManager.stopSession();

    if (ended) {
      this.metrics.recordSession(ended.totalDurationMs);
    }

    // Reset
    this.buffer.reset();
    this.validator.reset();
    this.whisperManager = null;
    this.whisperClient = null;

    return ended;
  }

  // ─── Audio Processing ───────────────────────────────────────

  /**
   * Handle an incoming audio chunk.
   */
  private handleChunk(chunk: AudioChunk): void {
    const sessionId = this.sessionManager.getSessionId();
    if (!sessionId) return;

    // Record chunk in session
    this.sessionManager.recordChunk(chunk.duration);

    // Add to buffer
    this.buffer.push(chunk);

    // Emit event
    try {
      this.eventBus.emit('audio:chunk-captured', {
        sessionId,
        chunkId: chunk.id,
        durationMs: chunk.duration,
      });
    } catch {
      // Best-effort
    }

    // Check for auto-flush
    if (this.buffer.shouldAutoFlush()) {
      this.flushBuffer().catch((err) => {
        this.logger.error(SOURCE, `Auto-flush failed: ${err}`);
      });
    }
  }

  /**
   * Flush the buffer and transcribe.
   */
  async flushBuffer(): Promise<TranscriptionResult> {
    const sessionId = this.sessionManager.getSessionId();
    if (!sessionId) {
      return { success: false, error: 'No active session' };
    }

    const state = this.buffer.getState();
    if (state.isEmpty) {
      return { success: false, error: 'Buffer is empty' };
    }

    // Merge and flush
    const audioData = this.buffer.flushMerged();
    const sampleRate =
      this.buffer.getSampleRate() || this.configService.getCaptureConfig().sampleRate;

    // Record flush
    this.metrics.recordFlush(state.totalDurationMs);
    try {
      this.eventBus.emit('audio:buffer-flushed', {
        sessionId,
        chunkCount: state.chunkCount,
        durationMs: state.totalDurationMs,
      });
    } catch {
      // Best-effort
    }

    return this.transcribe(audioData, sampleRate, sessionId);
  }

  /**
   * Transcribe audio data directly.
   */
  async transcribeAudio(audioData: Float32Array, sampleRate: number): Promise<TranscriptionResult> {
    const sessionId = this.sessionManager.getSessionId();
    if (!sessionId) {
      return { success: false, error: 'No active session' };
    }

    return this.transcribe(audioData, sampleRate, sessionId);
  }

  // ─── Diagnostics ────────────────────────────────────────────

  /**
   * Get diagnostics report.
   */
  getDiagnostics() {
    return this.diagnostics.getReport();
  }

  /**
   * Get metrics.
   */
  getMetrics() {
    return this.metrics.getMetrics();
  }

  // ─── Private ────────────────────────────────────────────────

  private async transcribe(
    audioData: Float32Array,
    sampleRate: number,
    sessionId: string,
  ): Promise<TranscriptionResult> {
    try {
      // Emit transcription started
      try {
        this.eventBus.emit('audio:transcription-started', {
          sessionId,
          chunkDurationMs: (audioData.length / sampleRate) * 1000,
        });
      } catch {
        // Best-effort
      }

      this.metrics.recordTranscriptionStart();
      this.sessionManager.setState('transcribing');

      // Call Whisper
      const whisperConfig = this.configService.getWhisperConfig();

      if (!this.whisperClient) {
        throw new Error('Whisper client not initialized');
      }

      const startTime = performance.now();
      const segment = await this.whisperClient.transcribe(
        audioData,
        sampleRate,
        whisperConfig.language,
        whisperConfig.model,
      );
      const latencyMs = performance.now() - startTime;

      this.metrics.recordWhisperResponse(latencyMs);
      this.metrics.recordTranscriptionSuccess(latencyMs);

      // Validate
      const validation = this.validator.validate(
        segment.text,
        segment.confidence,
        segment.timestamp,
      );

      // Add to session
      this.sessionManager.addSegment(segment);
      this.sessionManager.setState('listening');

      // Emit completion
      try {
        this.eventBus.emit('audio:transcription-completed', {
          sessionId,
          segmentId: segment.id,
          text: segment.text,
          latencyMs,
        });
      } catch {
        // Best-effort
      }

      this.logger.debug(
        SOURCE,
        `Transcription (${latencyMs.toFixed(0)}ms): "${segment.text.slice(0, 50)}"`,
      );

      return {
        success: true,
        segment,
        validated: {
          valid: validation.valid,
          cleaned: validation.cleaned,
          reasons: validation.reasons,
        },
      };
    } catch (error) {
      this.metrics.recordTranscriptionFailure();
      this.sessionManager.setState('listening');

      const errorMsg = (error as Error).message;

      // Emit failure
      try {
        this.eventBus.emit('audio:transcription-failed', {
          sessionId,
          error: errorMsg,
        });
      } catch {
        // Best-effort
      }

      this.diagnostics.recordError('TRANSCRIPTION_FAILED', errorMsg);
      this.logger.error(SOURCE, `Transcription failed: ${errorMsg}`);

      return { success: false, error: errorMsg };
    }
  }
}
