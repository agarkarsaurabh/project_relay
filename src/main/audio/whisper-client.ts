/**
 * Whisper Client.
 *
 * HTTP client for communicating with the Faster Whisper Python sidecar.
 * Provider-independent — only knows about the Whisper HTTP API contract.
 * Handles audio submission, response parsing, and error handling.
 */

import type { TranscriptSegment } from '../../shared/types/session.types';
import { BaseService } from '../services/base.service';
import type { LoggerService } from '../services/logger.service';
import { ERROR_CODES, AppError } from '../../shared/constants/errors';

const SOURCE = 'WhisperClient';

export class WhisperClient extends BaseService {
  private baseUrl: string;
  private logger: LoggerService;
  private timeoutMs: number;

  constructor(logger: LoggerService, port: number, timeoutMs = 30_000) {
    super(SOURCE);
    this.logger = logger;
    this.baseUrl = `http://127.0.0.1:${port}`;
    this.timeoutMs = timeoutMs;
  }

  /**
   * Update the base URL (after process restart with new port).
   */
  setPort(port: number): void {
    this.baseUrl = `http://127.0.0.1:${port}`;
  }

  /**
   * Transcribe audio data.
   *
   * @param audioData - Raw PCM float32 audio data
   * @param sampleRate - Sample rate in Hz
   * @param language - Language code
   * @param model - Model name
   * @returns Transcript segment
   */
  async transcribe(
    audioData: Float32Array,
    sampleRate: number,
    language = 'en',
    model = 'base',
  ): Promise<TranscriptSegment> {
    const startTime = performance.now();

    try {
      // Convert Float32Array to WAV format for the API
      const wavBuffer = this.float32ToWav(audioData, sampleRate);

      const formData = new FormData();
      formData.append('audio', new Blob([wavBuffer], { type: 'audio/wav' }), 'audio.wav');
      formData.append('language', language);
      formData.append('model', model);

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), this.timeoutMs);

      const response = await fetch(`${this.baseUrl}/transcribe`, {
        method: 'POST',
        body: formData,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errorText = await response.text();
        throw new AppError(
          ERROR_CODES.PROVIDER_ERROR,
          `Whisper HTTP ${response.status}: ${errorText.slice(0, 200)}`,
        );
      }

      const result = (await response.json()) as {
        text: string;
        confidence: number;
        language: string;
        segments?: Array<{ start: number; end: number; text: string }>;
      };

      const latencyMs = performance.now() - startTime;

      this.logger.debug(
        SOURCE,
        `Transcription completed in ${latencyMs.toFixed(0)}ms: "${result.text.slice(0, 50)}..."`,
      );

      return {
        id: `transcript-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        text: result.text,
        isPartial: false,
        timestamp: Date.now(),
        confidence: result.confidence,
      };
    } catch (error) {
      if (error instanceof AppError) throw error;

      const err = error as Error;
      if (err.name === 'AbortError') {
        throw new AppError(
          ERROR_CODES.PROVIDER_TIMEOUT,
          `Whisper request timed out after ${this.timeoutMs}ms`,
        );
      }

      throw new AppError(ERROR_CODES.PROVIDER_ERROR, `Whisper request failed: ${err.message}`);
    }
  }

  /**
   * Check if the Whisper server is reachable.
   */
  async checkHealth(): Promise<boolean> {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5_000);

      const response = await fetch(`${this.baseUrl}/health`, {
        signal: controller.signal,
      });

      clearTimeout(timeoutId);
      return response.ok;
    } catch {
      return false;
    }
  }

  /**
   * Convert Float32Array PCM to WAV buffer.
   */
  private float32ToWav(float32Array: Float32Array, sampleRate: number): ArrayBuffer {
    const numChannels = 1;
    const bitsPerSample = 16;
    const bytesPerSample = bitsPerSample / 8;
    const blockAlign = numChannels * bytesPerSample;
    const byteRate = sampleRate * blockAlign;
    const dataSize = float32Array.length * bytesPerSample;
    const headerSize = 44;
    const buffer = new ArrayBuffer(headerSize + dataSize);
    const view = new DataView(buffer);

    // WAV header
    this.writeString(view, 0, 'RIFF');
    view.setUint32(4, 36 + dataSize, true);
    this.writeString(view, 8, 'WAVE');
    this.writeString(view, 12, 'fmt ');
    view.setUint32(16, 16, true); // fmt chunk size
    view.setUint16(20, 1, true); // PCM format
    view.setUint16(22, numChannels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, byteRate, true);
    view.setUint16(32, blockAlign, true);
    view.setUint16(34, bitsPerSample, true);
    this.writeString(view, 36, 'data');
    view.setUint32(40, dataSize, true);

    // Write PCM samples
    let offset = headerSize;
    for (let i = 0; i < float32Array.length; i++) {
      const sample = Math.max(-1, Math.min(1, float32Array[i]!));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }

    return buffer;
  }

  private writeString(view: DataView, offset: number, str: string): void {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  }
}
