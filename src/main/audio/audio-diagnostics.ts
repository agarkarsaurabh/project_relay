/**
 * Audio Diagnostics.
 *
 * Provides runtime diagnostics for the Audio Pipeline.
 * Aggregates status from all audio subsystems.
 */

import type { AudioDiagnosticsReport } from '../../shared/types/audio.types';
import { BaseService } from '../services/base.service';
import type { AudioSessionManager } from './audio-session-manager';
import type { AudioBuffer } from './audio-buffer';
import type { AudioMetricsService } from './audio-metrics.service';
import type { WhisperProcessManager } from './whisper-process-manager';

const SOURCE = 'AudioDiagnostics';

/** Error history entry */
interface ErrorEntry {
  code: string;
  message: string;
  timestamp: number;
}

export class AudioDiagnostics extends BaseService {
  private sessionManager: AudioSessionManager;
  private buffer: AudioBuffer;
  private metricsService: AudioMetricsService;
  private whisperManager: WhisperProcessManager;

  /** Error history */
  private errors: ErrorEntry[] = [];
  private maxErrors = 100;

  constructor(
    sessionManager: AudioSessionManager,
    buffer: AudioBuffer,
    metricsService: AudioMetricsService,
    whisperManager: WhisperProcessManager,
  ) {
    super(SOURCE);
    this.sessionManager = sessionManager;
    this.buffer = buffer;
    this.metricsService = metricsService;
    this.whisperManager = whisperManager;
  }

  /**
   * Record an error.
   */
  recordError(code: string, message: string): void {
    this.errors.push({ code, message, timestamp: Date.now() });

    // Trim old errors
    if (this.errors.length > this.maxErrors) {
      this.errors = this.errors.slice(-this.maxErrors);
    }
  }

  /**
   * Get full diagnostics report.
   */
  getReport(): AudioDiagnosticsReport {
    const whisperInfo = this.whisperManager.getInfo();
    const bufferState = this.buffer.getState();
    const metrics = this.metricsService.getMetrics();
    const session = this.sessionManager.getSession();

    return {
      microphone: {
        available: true, // Would check actual device availability
        active: this.sessionManager.hasActiveSession(),
        deviceId: session?.config.deviceId,
        deviceLabel: undefined,
      },
      whisper: whisperInfo,
      session,
      buffer: bufferState,
      config: session?.config ?? {
        source: 'microphone',
        sampleRate: 16_000,
        channels: 1,
        chunkDurationMs: 30,
      },
      metrics,
      errors: [...this.errors],
    };
  }

  /**
   * Get recent errors.
   */
  getRecentErrors(limit = 10): ErrorEntry[] {
    return this.errors.slice(-limit);
  }

  /**
   * Clear error history.
   */
  clearErrors(): void {
    this.errors = [];
  }
}
