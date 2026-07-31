/**
 * Audio Buffer.
 *
 * Reusable buffer for audio chunks with configurable limits.
 * Prevents uncontrolled memory growth.
 * Supports flush, reset, and cancellation.
 */

import type {
  AudioChunk,
  AudioBufferConfig,
  AudioBufferState,
} from '../../shared/types/audio.types';

const DEFAULT_CONFIG: AudioBufferConfig = {
  maxChunks: 500,
  maxDurationMs: 60_000,
  autoFlushThresholdMs: 0,
};

export class AudioBuffer {
  private chunks: AudioChunk[] = [];
  private config: AudioBufferConfig;

  constructor(config?: Partial<AudioBufferConfig>) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /**
   * Add an audio chunk to the buffer.
   */
  push(chunk: AudioChunk): void {
    this.chunks.push(chunk);

    // Enforce max chunks (drop oldest)
    while (this.chunks.length > this.config.maxChunks) {
      this.chunks.shift();
    }

    // Enforce max duration (drop oldest)
    while (this.getTotalDurationMs() > this.config.maxDurationMs && this.chunks.length > 1) {
      this.chunks.shift();
    }
  }

  /**
   * Flush all chunks and return them.
   */
  flush(): AudioChunk[] {
    const flushed = [...this.chunks];
    this.chunks = [];
    return flushed;
  }

  /**
   * Get and merge all buffered audio into a single Float32Array.
   */
  flushMerged(): Float32Array {
    const flushed = this.flush();
    if (flushed.length === 0) return new Float32Array(0);

    const totalLength = flushed.reduce((sum, chunk) => sum + chunk.data.length, 0);
    const merged = new Float32Array(totalLength);
    let offset = 0;

    for (const chunk of flushed) {
      merged.set(chunk.data, offset);
      offset += chunk.data.length;
    }

    return merged;
  }

  /**
   * Peek at chunks without removing them.
   */
  peek(limit?: number): AudioChunk[] {
    return limit ? this.chunks.slice(0, limit) : [...this.chunks];
  }

  /**
   * Get the number of chunks.
   */
  get length(): number {
    return this.chunks.length;
  }

  /**
   * Get total duration in milliseconds.
   */
  getTotalDurationMs(): number {
    return this.chunks.reduce((sum, chunk) => sum + chunk.duration, 0);
  }

  /**
   * Get total size in bytes (approximate).
   */
  getBytesSize(): number {
    return this.chunks.reduce((sum, chunk) => sum + chunk.data.byteLength, 0);
  }

  /**
   * Get current buffer state.
   */
  getState(): AudioBufferState {
    const totalDurationMs = this.getTotalDurationMs();
    return {
      chunkCount: this.chunks.length,
      totalDurationMs,
      isFull:
        this.chunks.length >= this.config.maxChunks || totalDurationMs >= this.config.maxDurationMs,
      isEmpty: this.chunks.length === 0,
    };
  }

  /**
   * Check if auto-flush threshold is reached.
   */
  shouldAutoFlush(): boolean {
    if (this.config.autoFlushThresholdMs <= 0) return false;
    return this.getTotalDurationMs() >= this.config.autoFlushThresholdMs;
  }

  /**
   * Reset the buffer (discard all chunks).
   */
  reset(): void {
    this.chunks = [];
  }

  /**
   * Get the sample rate (from the first chunk, or 0 if empty).
   */
  getSampleRate(): number {
    return this.chunks.length > 0 ? this.chunks[0]!.sampleRate : 0;
  }

  /**
   * Remove the most recent N chunks (undo).
   */
  popLast(n: number): AudioChunk[] {
    const popped: AudioChunk[] = [];
    for (let i = 0; i < n && this.chunks.length > 0; i++) {
      popped.push(this.chunks.pop()!);
    }
    return popped.reverse();
  }
}
