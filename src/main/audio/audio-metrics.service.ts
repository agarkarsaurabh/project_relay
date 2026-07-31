/**
 * Audio Metrics Service.
 *
 * Tracks audio pipeline metrics: recording, transcription, buffer, whisper.
 * In-memory only — no persistence.
 */

import type { AudioMetrics } from '../../shared/types/audio.types';
import { BaseService } from '../services/base.service';

const SOURCE = 'AudioMetricsService';

export class AudioMetricsService extends BaseService {
  private metrics: AudioMetrics = {
    recording: { totalSessions: 0, totalDurationMs: 0, averageSessionDurationMs: 0 },
    transcription: {
      totalTranscriptions: 0,
      successfulTranscriptions: 0,
      failedTranscriptions: 0,
      averageLatencyMs: 0,
    },
    buffer: { totalFlushes: 0, averageFlushSizeMs: 0, peakUsageMs: 0 },
    whisper: { restartCount: 0, averageResponseTimeMs: 0, totalRequests: 0 },
  };

  private totalLatencyMs = 0;
  private totalFlushDurationMs = 0;
  private totalWhisperTimeMs = 0;

  constructor() {
    super(SOURCE);
  }

  // ─── Recording ──────────────────────────────────────────────

  recordSession(durationMs: number): void {
    this.metrics.recording.totalSessions++;
    this.metrics.recording.totalDurationMs += durationMs;
    this.metrics.recording.averageSessionDurationMs =
      this.metrics.recording.totalDurationMs / this.metrics.recording.totalSessions;
  }

  // ─── Transcription ──────────────────────────────────────────

  recordTranscriptionStart(): void {
    this.metrics.transcription.totalTranscriptions++;
  }

  recordTranscriptionSuccess(latencyMs: number): void {
    this.metrics.transcription.successfulTranscriptions++;
    this.totalLatencyMs += latencyMs;
    this.metrics.transcription.averageLatencyMs =
      this.totalLatencyMs / this.metrics.transcription.successfulTranscriptions;
  }

  recordTranscriptionFailure(): void {
    this.metrics.transcription.failedTranscriptions++;
  }

  // ─── Buffer ─────────────────────────────────────────────────

  recordFlush(durationMs: number): void {
    this.metrics.buffer.totalFlushes++;
    this.totalFlushDurationMs += durationMs;
    this.metrics.buffer.averageFlushSizeMs =
      this.totalFlushDurationMs / this.metrics.buffer.totalFlushes;
    if (durationMs > this.metrics.buffer.peakUsageMs) {
      this.metrics.buffer.peakUsageMs = durationMs;
    }
  }

  // ─── Whisper ────────────────────────────────────────────────

  recordWhisperRestart(): void {
    this.metrics.whisper.restartCount++;
  }

  recordWhisperResponse(timeMs: number): void {
    this.metrics.whisper.totalRequests++;
    this.totalWhisperTimeMs += timeMs;
    this.metrics.whisper.averageResponseTimeMs =
      this.totalWhisperTimeMs / this.metrics.whisper.totalRequests;
  }

  // ─── Read ───────────────────────────────────────────────────

  getMetrics(): AudioMetrics {
    return { ...this.metrics };
  }

  reset(): void {
    this.metrics = {
      recording: { totalSessions: 0, totalDurationMs: 0, averageSessionDurationMs: 0 },
      transcription: {
        totalTranscriptions: 0,
        successfulTranscriptions: 0,
        failedTranscriptions: 0,
        averageLatencyMs: 0,
      },
      buffer: { totalFlushes: 0, averageFlushSizeMs: 0, peakUsageMs: 0 },
      whisper: { restartCount: 0, averageResponseTimeMs: 0, totalRequests: 0 },
    };
    this.totalLatencyMs = 0;
    this.totalFlushDurationMs = 0;
    this.totalWhisperTimeMs = 0;
  }
}
