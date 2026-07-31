/**
 * Audio Capture Service.
 *
 * Abstracts audio capture for different sources (microphone, system, mixed).
 * Emits chunks to a callback for downstream processing.
 * Platform-agnostic — avoids direct platform assumptions.
 *
 * Future: Can integrate with Web Audio API, Node native modules, etc.
 */

import type { AudioChunk, AudioCaptureConfig } from '../../shared/types/audio.types';
import { BaseService } from '../services/base.service';
import type { LoggerService } from '../services/logger.service';

const SOURCE = 'AudioCaptureService';

/** Callback type for captured audio chunks */
export type AudioChunkCallback = (chunk: AudioChunk) => void;

export class AudioCaptureService extends BaseService {
  private logger: LoggerService;
  private config: AudioCaptureConfig;
  private callback: AudioChunkCallback | null = null;
  private isCapturing = false;
  private chunkIdCounter = 0;

  constructor(logger: LoggerService, config: AudioCaptureConfig) {
    super(SOURCE);
    this.logger = logger;
    this.config = config;
  }

  /**
   * Begin capturing audio.
   */
  beginCapture(callback: AudioChunkCallback): void {
    if (this.isCapturing) {
      this.logger.warn(SOURCE, 'Already capturing');
      return;
    }

    this.callback = callback;
    this.isCapturing = true;

    this.logger.info(
      SOURCE,
      `Started capturing (${this.config.source}, ${this.config.sampleRate}Hz, ${this.config.channels}ch)`,
    );
  }

  /**
   * End capturing audio.
   */
  endCapture(): void {
    if (!this.isCapturing) return;

    this.isCapturing = false;
    this.callback = null;

    this.logger.info(SOURCE, 'Stopped capturing');
  }

  /**
   * Feed audio data into the capture service.
   * This is the entry point for audio data from platform-specific capture.
   *
   * @param data - Raw PCM float32 audio data
   * @param sampleRate - Actual sample rate of the data
   */
  feed(data: Float32Array, sampleRate: number): void {
    if (!this.isCapturing || !this.callback) return;

    const chunk: AudioChunk = {
      id: `chunk-${++this.chunkIdCounter}`,
      data,
      sampleRate,
      timestamp: Date.now(),
      duration: (data.length / sampleRate) * 1000,
      channels: this.config.channels,
    };

    this.callback(chunk);
  }

  /**
   * Generate a synthetic audio chunk (for testing/demo).
   * Creates silence.
   */
  generateSilence(durationMs: number): AudioChunk {
    const samples = Math.floor(this.config.sampleRate * (durationMs / 1000));
    const data = new Float32Array(samples);

    return {
      id: `chunk-${++this.chunkIdCounter}`,
      data,
      sampleRate: this.config.sampleRate,
      timestamp: Date.now(),
      duration: durationMs,
      channels: this.config.channels,
    };
  }

  /**
   * Check if currently capturing.
   */
  getIsCapturing(): boolean {
    return this.isCapturing;
  }

  /**
   * Get current configuration.
   */
  getConfig(): AudioCaptureConfig {
    return { ...this.config };
  }

  /**
   * Update configuration.
   */
  updateConfig(config: Partial<AudioCaptureConfig>): void {
    this.config = { ...this.config, ...config };
  }
}
