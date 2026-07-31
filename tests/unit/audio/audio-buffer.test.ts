import { describe, it, expect } from 'vitest';
import { AudioBuffer } from '../../../src/main/audio/audio-buffer';
import type { AudioChunk } from '../../../src/shared/types/audio.types';

function makeChunk(durationMs: number, sampleRate = 16_000): AudioChunk {
  const samples = Math.floor(sampleRate * (durationMs / 1000));
  return {
    id: `chunk-${Math.random().toString(36).slice(2, 8)}`,
    data: new Float32Array(samples),
    sampleRate,
    timestamp: Date.now(),
    duration: durationMs,
    channels: 1,
  };
}

describe('AudioBuffer', () => {
  it('should push and read chunks', () => {
    const buffer = new AudioBuffer();
    const chunk = makeChunk(100);
    buffer.push(chunk);

    expect(buffer.length).toBe(1);
    expect(buffer.getState().isEmpty).toBe(false);
  });

  it('should flush and return all chunks', () => {
    const buffer = new AudioBuffer();
    buffer.push(makeChunk(50));
    buffer.push(makeChunk(100));

    const flushed = buffer.flush();
    expect(flushed).toHaveLength(2);
    expect(buffer.length).toBe(0);
    expect(buffer.getState().isEmpty).toBe(true);
  });

  it('should flush merged audio', () => {
    const buffer = new AudioBuffer();

    // Two 100ms chunks at 16kHz = 1600 samples each
    const chunk1 = makeChunk(100);
    const chunk2 = makeChunk(100);
    // Fill data with non-zero values
    chunk1.data[0] = 0.5;
    chunk2.data[0] = 0.25;

    buffer.push(chunk1);
    buffer.push(chunk2);

    const merged = buffer.flushMerged();
    expect(merged.length).toBe(3200);
    expect(merged[0]).toBeCloseTo(0.5);
    expect(merged[1600]).toBeCloseTo(0.25);
  });

  it('should respect maxChunks limit', () => {
    const buffer = new AudioBuffer({ maxChunks: 3 });
    for (let i = 0; i < 5; i++) {
      buffer.push(makeChunk(10));
    }

    expect(buffer.length).toBe(3);
  });

  it('should respect maxDurationMs limit', () => {
    const buffer = new AudioBuffer({ maxDurationMs: 100 });
    buffer.push(makeChunk(80));
    buffer.push(makeChunk(80)); // Total 160 > 100, oldest dropped

    expect(buffer.getTotalDurationMs()).toBeLessThanOrEqual(100);
  });

  it('should detect auto-flush threshold', () => {
    const buffer = new AudioBuffer({ autoFlushThresholdMs: 100 });
    buffer.push(makeChunk(60));
    expect(buffer.shouldAutoFlush()).toBe(false);

    buffer.push(makeChunk(50));
    expect(buffer.shouldAutoFlush()).toBe(true);
  });

  it('should reset the buffer', () => {
    const buffer = new AudioBuffer();
    buffer.push(makeChunk(100));
    buffer.reset();

    expect(buffer.length).toBe(0);
    expect(buffer.getState().isEmpty).toBe(true);
  });

  it('should return sample rate from first chunk', () => {
    const buffer = new AudioBuffer();
    expect(buffer.getSampleRate()).toBe(0);

    buffer.push(makeChunk(100, 44_100));
    expect(buffer.getSampleRate()).toBe(44_100);
  });

  it('should peek without removing', () => {
    const buffer = new AudioBuffer();
    buffer.push(makeChunk(50));
    buffer.push(makeChunk(100));

    const peeked = buffer.peek(1);
    expect(peeked).toHaveLength(1);
    expect(buffer.length).toBe(2); // Not removed
  });

  it('should track state correctly', () => {
    const buffer = new AudioBuffer();
    const state = buffer.getState();

    expect(state.chunkCount).toBe(0);
    expect(state.totalDurationMs).toBe(0);
    expect(state.isFull).toBe(false);
    expect(state.isEmpty).toBe(true);
  });

  it('should popLast for undo', () => {
    const buffer = new AudioBuffer();
    buffer.push(makeChunk(50));
    buffer.push(makeChunk(100));
    buffer.push(makeChunk(30));

    const popped = buffer.popLast(2);
    expect(popped).toHaveLength(2);
    expect(buffer.length).toBe(1);
  });
});
