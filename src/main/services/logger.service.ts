/**
 * Logger Service.
 *
 * Structured logging with levels: DEBUG, INFO, WARN, ERROR.
 * Features: file rotation, session-scoped logs, performance timing, crash logs.
 * Logs to %APPDATA%/ProjectRelay/logs/.
 */

import * as fs from 'fs/promises';
import * as fsSync from 'fs';
import * as path from 'path';
import { app } from 'electron';
import { BaseService } from './base.service';

export type LogLevel = 'DEBUG' | 'INFO' | 'WARN' | 'ERROR';

interface LogEntry {
  timestamp: string;
  level: LogLevel;
  source: string;
  message: string;
  data?: unknown;
  sessionId?: string;
  durationMs?: number;
}

export class LoggerService extends BaseService {
  private logDir: string;
  private logFile: string;
  private developerMode: boolean;
  private minLevel: LogLevel;
  private sessionId: string | null = null;
  private maxLogSizeBytes = 10 * 1024 * 1024; // 10MB

  private static readonly LEVEL_PRIORITY: Record<LogLevel, number> = {
    DEBUG: 0,
    INFO: 1,
    WARN: 2,
    ERROR: 3,
  };

  constructor(developerMode = false) {
    super('LoggerService');
    this.developerMode = developerMode;
    this.minLevel = developerMode ? 'DEBUG' : 'INFO';

    const userDataPath = app.getPath('userData');
    this.logDir = path.join(userDataPath, 'logs');
    this.logFile = this.resolveLogFile();
    this.ensureLogDir();
  }

  // ─── Public API ────────────────────────────────────────────────

  debug(source: string, message: string, data?: unknown): void {
    this.log('DEBUG', source, message, data);
  }

  info(source: string, message: string, data?: unknown): void {
    this.log('INFO', source, message, data);
  }

  warn(source: string, message: string, data?: unknown): void {
    this.log('WARN', source, message, data);
  }

  error(source: string, message: string, data?: unknown): void {
    this.log('ERROR', source, message, data);
  }

  // ─── Session logs ──────────────────────────────────────────────

  /** Bind subsequent logs to a session ID */
  setSessionId(sessionId: string | null): void {
    this.sessionId = sessionId;
  }

  // ─── Performance timing ────────────────────────────────────────

  /**
   * Measure execution time of an async operation.
   * Returns the result and logs duration at DEBUG level.
   */
  async time<T>(source: string, operation: string, fn: () => Promise<T>): Promise<T> {
    const start = performance.now();
    try {
      const result = await fn();
      const durationMs = performance.now() - start;
      this.debug(source, `${operation} completed`, { durationMs: Math.round(durationMs) });
      return result;
    } catch (error) {
      const durationMs = performance.now() - start;
      this.debug(source, `${operation} failed`, { durationMs: Math.round(durationMs), error });
      throw error;
    }
  }

  /**
   * Measure synchronous execution time.
   */
  timeSync<T>(source: string, operation: string, fn: () => T): T {
    const start = performance.now();
    try {
      const result = fn();
      const durationMs = performance.now() - start;
      this.debug(source, `${operation} completed`, { durationMs: Math.round(durationMs) });
      return result;
    } catch (error) {
      const durationMs = performance.now() - start;
      this.debug(source, `${operation} failed`, { durationMs: Math.round(durationMs), error });
      throw error;
    }
  }

  // ─── Crash logs ────────────────────────────────────────────────

  /** Write a crash report to a separate file */
  async writeCrashLog(source: string, error: Error): Promise<void> {
    const crashFile = path.join(this.logDir, 'crash.log');
    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level: 'ERROR',
      source,
      message: `CRASH: ${error.message}`,
      data: {
        stack: error.stack,
        name: error.name,
      },
    };

    try {
      await fs.appendFile(crashFile, JSON.stringify(entry, null, 2) + '\n---\n', 'utf-8');
    } catch {
      // Silent fail
    }
  }

  // ─── Configuration ─────────────────────────────────────────────

  setDeveloperMode(enabled: boolean): void {
    this.developerMode = enabled;
    this.minLevel = enabled ? 'DEBUG' : 'INFO';
  }

  getDeveloperMode(): boolean {
    return this.developerMode;
  }

  // ─── Internal ──────────────────────────────────────────────────

  private log(level: LogLevel, source: string, message: string, data?: unknown): void {
    if (LoggerService.LEVEL_PRIORITY[level] < LoggerService.LEVEL_PRIORITY[this.minLevel]) {
      return;
    }

    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level,
      source,
      message,
      data,
    };

    if (this.sessionId) {
      entry.sessionId = this.sessionId;
    }

    this.writeToFile(entry);

    if (this.developerMode) {
      this.writeToConsole(entry);
    }
  }

  private writeToFile(entry: LogEntry): void {
    try {
      const line = JSON.stringify(entry) + '\n';
      fsSync.appendFileSync(this.logFile, line, 'utf-8');
      this.checkRotation();
    } catch {
      // Silent fail
    }
  }

  private writeToConsole(entry: LogEntry): void {
    const prefix = `[${entry.timestamp}] [${entry.level}] [${entry.source}]`;
    const message = `${prefix} ${entry.message}`;

    switch (entry.level) {
      case 'DEBUG':
        console.debug(message, entry.data ?? '');
        break;
      case 'INFO':
        console.info(message, entry.data ?? '');
        break;
      case 'WARN':
        console.warn(message, entry.data ?? '');
        break;
      case 'ERROR':
        console.error(message, entry.data ?? '');
        break;
    }
  }

  /**
   * Check if the log file exceeds max size and rotate if needed.
   */
  private checkRotation(): void {
    try {
      if (this.logFile.includes('.rotated')) return; // Already rotated

      const stats = fsSync.statSync(this.logFile);
      if (stats.size > this.maxLogSizeBytes) {
        const rotatedFile = this.logFile.replace('.log', `.rotated.${Date.now()}.log`);
        fsSync.renameSync(this.logFile, rotatedFile);
        this.logFile = this.resolveLogFile();

        this.info('LoggerService', `Log rotated to ${path.basename(rotatedFile)}`);
      }
    } catch {
      // Silent fail — rotation is best-effort
    }
  }

  private ensureLogDir(): void {
    try {
      if (!fsSync.existsSync(this.logDir)) {
        fsSync.mkdirSync(this.logDir, { recursive: true });
      }
    } catch {
      // Silent fail
    }
  }

  private resolveLogFile(): string {
    const now = new Date();
    const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    return path.join(this.logDir, `relay-${dateStr}.log`);
  }
}
