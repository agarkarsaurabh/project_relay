import { describe, it, expect, beforeEach } from 'vitest';
import { AudioCaptureService } from '../../../src/main/audio/audio-capture.service';
import type { AudioChunk } from '../../../src/shared/types/audio.types';

const DEFAULT_CONFIG = {
  source: 'microphone' as const,
  sampleRate: 16_000,
  channels: 1,
  chunkDurationMs: 30,
};

describe('AudioCaptureService', () => {
  let service: AudioCaptureService;
  let capturedChunks: AudioChunk[];

  beforeEach(() => {
    service = new AudioCaptureService(
      { info: () => {}, warn: () => {}, error: () => {}, debug: () => {} } as never,
      DEFAULT_CONFIG,
    );
    capturedChunks = [];
  });

  it('should begin and end capture', () => {
    service.beginCapture((chunk) => capturedChunks.push(chunk));
    expect(service.getIsCapturing()).toBe(true);

    service.endCapture();
    expect(service.getIsCapturing()).toBe(false);
  });

  it('should feed audio data and emit chunks', () => {
    service.beginCapture((chunk) => capturedChunks.push(chunk));

    const data = new Float32Array(1600); // 100ms at 16kHz
    service.feed(data, 16_000);

    expect(capturedChunks).toHaveLength(1);
    expect(capturedChunks[0]!.duration).toBeCloseTo(100, 0);
  });

  it('should not emit when not capturing', () => {
    service.feed(new Float32Array(1600), 16_000);
    expect(capturedChunks).toHaveLength(0);
  });

  it('should generate silence chunks', () => {
    const chunk = service.generateSilence(100);
    expect(chunk.data.length).toBe(1600);
    expect(chunk.duration).toBeCloseTo(100, 0);
    expect(chunk.sampleRate).toBe(16_000);
  });

  it('should not start capturing twice', () => {
    service.beginCapture((chunk) => capturedChunks.push(chunk));
    service.beginCapture((chunk) => capturedChunks.push(chunk));

    service.feed(new Float32Array(1600), 16_000);
    expect(capturedChunks).toHaveLength(1);
  });

  it('should get config', () => {
    expect(service.getConfig().source).toBe('microphone');
  });

  it('should update config', () => {
    service.updateConfig({ sampleRate: 44_100 });
    expect(service.getConfig().sampleRate).toBe(44_100);
  });
});
