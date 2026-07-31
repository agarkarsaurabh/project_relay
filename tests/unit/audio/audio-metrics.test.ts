import { describe, it, expect, beforeEach } from 'vitest';
import { AudioMetricsService } from '../../../src/main/audio/audio-metrics.service';

describe('AudioMetricsService', () => {
  let metrics: AudioMetricsService;

  beforeEach(() => {
    metrics = new AudioMetricsService();
  });

  it('should track recording sessions', () => {
    metrics.recordSession(5000);
    metrics.recordSession(3000);

    const m = metrics.getMetrics();
    expect(m.recording.totalSessions).toBe(2);
    expect(m.recording.totalDurationMs).toBe(8000);
    expect(m.recording.averageSessionDurationMs).toBe(4000);
  });

  it('should track transcription metrics', () => {
    metrics.recordTranscriptionStart();
    metrics.recordTranscriptionSuccess(150);
    metrics.recordTranscriptionStart();
    metrics.recordTranscriptionFailure();

    const m = metrics.getMetrics();
    expect(m.transcription.totalTranscriptions).toBe(2);
    expect(m.transcription.successfulTranscriptions).toBe(1);
    expect(m.transcription.failedTranscriptions).toBe(1);
    expect(m.transcription.averageLatencyMs).toBe(150);
  });

  it('should track buffer metrics', () => {
    metrics.recordFlush(5000);
    metrics.recordFlush(3000);

    const m = metrics.getMetrics();
    expect(m.buffer.totalFlushes).toBe(2);
    expect(m.buffer.averageFlushSizeMs).toBe(4000);
    expect(m.buffer.peakUsageMs).toBe(5000);
  });

  it('should track whisper metrics', () => {
    metrics.recordWhisperRestart();
    metrics.recordWhisperResponse(200);
    metrics.recordWhisperResponse(300);

    const m = metrics.getMetrics();
    expect(m.whisper.restartCount).toBe(1);
    expect(m.whisper.totalRequests).toBe(2);
    expect(m.whisper.averageResponseTimeMs).toBe(250);
  });

  it('should reset all metrics', () => {
    metrics.recordSession(5000);
    metrics.recordTranscriptionStart();
    metrics.recordWhisperRestart();
    metrics.reset();

    const m = metrics.getMetrics();
    expect(m.recording.totalSessions).toBe(0);
    expect(m.transcription.totalTranscriptions).toBe(0);
    expect(m.whisper.restartCount).toBe(0);
  });

  it('should return a copy', () => {
    metrics.recordSession(1000);
    const m1 = metrics.getMetrics();
    const m2 = metrics.getMetrics();
    expect(m1).not.toBe(m2);
    expect(m1).toEqual(m2);
  });

  it('should track peak buffer usage', () => {
    metrics.recordFlush(1000);
    metrics.recordFlush(5000);
    metrics.recordFlush(3000);

    const m = metrics.getMetrics();
    expect(m.buffer.peakUsageMs).toBe(5000);
  });

  it('should handle zero sessions', () => {
    const m = metrics.getMetrics();
    expect(m.recording.averageSessionDurationMs).toBe(0);
    expect(m.transcription.averageLatencyMs).toBe(0);
    expect(m.whisper.averageResponseTimeMs).toBe(0);
  });
});
