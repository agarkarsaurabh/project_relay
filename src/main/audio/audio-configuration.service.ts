/**
 * Audio Configuration Service.
 *
 * Manages audio pipeline configuration.
 * Validates settings, provides defaults, supports hot-reload.
 */

import type {
  AudioCaptureConfig,
  WhisperConfig,
  AudioBufferConfig,
} from '../../shared/types/audio.types';
import { BaseService } from '../services/base.service';
import type { LoggerService } from '../services/logger.service';

const SOURCE = 'AudioConfigurationService';

/** Default audio capture config */
const DEFAULT_CAPTURE_CONFIG: AudioCaptureConfig = {
  source: 'microphone',
  sampleRate: 16_000,
  channels: 1,
  chunkDurationMs: 30,
};

/** Default Whisper config */
const DEFAULT_WHISPER_CONFIG: WhisperConfig = {
  model: 'base',
  language: 'en',
  computeType: 'int8',
  device: 'cpu',
  cpuThreads: 0,
  vadFilter: true,
};

/** Default buffer config */
const DEFAULT_BUFFER_CONFIG: AudioBufferConfig = {
  maxChunks: 500,
  maxDurationMs: 60_000,
  autoFlushThresholdMs: 5_000,
};

/** Maximum allowed sample rate */
const MAX_SAMPLE_RATE = 48_000;

/** Maximum chunk duration */
const MAX_CHUNK_DURATION_MS = 1_000;

/** Valid models */
const VALID_MODELS = ['tiny', 'base', 'small', 'medium', 'large-v3'];

/** Valid compute types */
const VALID_COMPUTE_TYPES = ['int8', 'float16', 'float32'];

export class AudioConfigurationService extends BaseService {
  private logger: LoggerService;
  private captureConfig: AudioCaptureConfig;
  private whisperConfig: WhisperConfig;
  private bufferConfig: AudioBufferConfig;

  constructor(logger: LoggerService) {
    super(SOURCE);
    this.logger = logger;
    this.captureConfig = { ...DEFAULT_CAPTURE_CONFIG };
    this.whisperConfig = { ...DEFAULT_WHISPER_CONFIG };
    this.bufferConfig = { ...DEFAULT_BUFFER_CONFIG };
  }

  /**
   * Update capture configuration with validation.
   */
  updateCaptureConfig(partial: Partial<AudioCaptureConfig>): void {
    if (partial.source && !['microphone', 'system', 'mixed'].includes(partial.source)) {
      this.logger.warn(SOURCE, `Invalid source: ${partial.source}`);
      return;
    }

    if (
      partial.sampleRate &&
      (partial.sampleRate < 8_000 || partial.sampleRate > MAX_SAMPLE_RATE)
    ) {
      this.logger.warn(SOURCE, `Invalid sample rate: ${partial.sampleRate}`);
      return;
    }

    if (partial.channels && (partial.channels < 1 || partial.channels > 2)) {
      this.logger.warn(SOURCE, `Invalid channels: ${partial.channels}`);
      return;
    }

    if (
      partial.chunkDurationMs &&
      (partial.chunkDurationMs < 10 || partial.chunkDurationMs > MAX_CHUNK_DURATION_MS)
    ) {
      this.logger.warn(SOURCE, `Invalid chunk duration: ${partial.chunkDurationMs}`);
      return;
    }

    this.captureConfig = { ...this.captureConfig, ...partial };
    this.logger.info(SOURCE, 'Capture config updated');
  }

  /**
   * Update Whisper configuration with validation.
   */
  updateWhisperConfig(partial: Partial<WhisperConfig>): void {
    if (partial.model && !VALID_MODELS.includes(partial.model)) {
      this.logger.warn(
        SOURCE,
        `Invalid model: ${partial.model}. Valid: ${VALID_MODELS.join(', ')}`,
      );
      return;
    }

    if (partial.computeType && !VALID_COMPUTE_TYPES.includes(partial.computeType)) {
      this.logger.warn(SOURCE, `Invalid compute type: ${partial.computeType}`);
      return;
    }

    if (partial.device && !['cpu', 'cuda'].includes(partial.device)) {
      this.logger.warn(SOURCE, `Invalid device: ${partial.device}`);
      return;
    }

    this.whisperConfig = { ...this.whisperConfig, ...partial };
    this.logger.info(SOURCE, 'Whisper config updated');
  }

  /**
   * Update buffer configuration with validation.
   */
  updateBufferConfig(partial: Partial<AudioBufferConfig>): void {
    if (partial.maxChunks && partial.maxChunks < 1) {
      this.logger.warn(SOURCE, 'Invalid maxChunks');
      return;
    }

    if (partial.maxDurationMs && partial.maxDurationMs < 1_000) {
      this.logger.warn(SOURCE, 'Invalid maxDurationMs');
      return;
    }

    this.bufferConfig = { ...this.bufferConfig, ...partial };
    this.logger.info(SOURCE, 'Buffer config updated');
  }

  /**
   * Get current configurations.
   */
  getCaptureConfig(): AudioCaptureConfig {
    return { ...this.captureConfig };
  }

  getWhisperConfig(): WhisperConfig {
    return { ...this.whisperConfig };
  }

  getBufferConfig(): AudioBufferConfig {
    return { ...this.bufferConfig };
  }

  /**
   * Reset to defaults.
   */
  resetToDefaults(): void {
    this.captureConfig = { ...DEFAULT_CAPTURE_CONFIG };
    this.whisperConfig = { ...DEFAULT_WHISPER_CONFIG };
    this.bufferConfig = { ...DEFAULT_BUFFER_CONFIG };
    this.logger.info(SOURCE, 'Configuration reset to defaults');
  }
}
