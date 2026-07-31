import { describe, it, expect, beforeEach } from 'vitest';
import { AudioConfigurationService } from '../../../src/main/audio/audio-configuration.service';

describe('AudioConfigurationService', () => {
  let config: AudioConfigurationService;

  beforeEach(() => {
    config = new AudioConfigurationService({
      info: () => {},
      warn: () => {},
      error: () => {},
      debug: () => {},
    } as never);
  });

  it('should return default capture config', () => {
    const capture = config.getCaptureConfig();
    expect(capture.source).toBe('microphone');
    expect(capture.sampleRate).toBe(16_000);
    expect(capture.channels).toBe(1);
    expect(capture.chunkDurationMs).toBe(30);
  });

  it('should return default whisper config', () => {
    const whisper = config.getWhisperConfig();
    expect(whisper.model).toBe('base');
    expect(whisper.language).toBe('en');
    expect(whisper.computeType).toBe('int8');
    expect(whisper.device).toBe('cpu');
  });

  it('should return default buffer config', () => {
    const buffer = config.getBufferConfig();
    expect(buffer.maxChunks).toBe(500);
    expect(buffer.maxDurationMs).toBe(60_000);
  });

  it('should update capture config', () => {
    config.updateCaptureConfig({ sampleRate: 44_100, channels: 2 });
    const capture = config.getCaptureConfig();
    expect(capture.sampleRate).toBe(44_100);
    expect(capture.channels).toBe(2);
    expect(capture.source).toBe('microphone'); // Preserved
  });

  it('should reject invalid source', () => {
    config.updateCaptureConfig({ source: 'invalid' as never });
    expect(config.getCaptureConfig().source).toBe('microphone');
  });

  it('should reject invalid sample rate', () => {
    config.updateCaptureConfig({ sampleRate: 100 }); // Too low
    expect(config.getCaptureConfig().sampleRate).toBe(16_000);
  });

  it('should reject invalid model', () => {
    config.updateWhisperConfig({ model: 'nonexistent' });
    expect(config.getWhisperConfig().model).toBe('base');
  });

  it('should update whisper config', () => {
    config.updateWhisperConfig({ model: 'small', language: 'es' });
    const whisper = config.getWhisperConfig();
    expect(whisper.model).toBe('small');
    expect(whisper.language).toBe('es');
  });

  it('should reset to defaults', () => {
    config.updateCaptureConfig({ sampleRate: 44_100 });
    config.updateWhisperConfig({ model: 'small' });
    config.resetToDefaults();

    expect(config.getCaptureConfig().sampleRate).toBe(16_000);
    expect(config.getWhisperConfig().model).toBe('base');
  });

  it('should reject invalid buffer config', () => {
    config.updateBufferConfig({ maxChunks: -1 });
    expect(config.getBufferConfig().maxChunks).toBe(500);
  });

  it('should return copies', () => {
    const c1 = config.getCaptureConfig();
    const c2 = config.getCaptureConfig();
    expect(c1).not.toBe(c2);
    expect(c1).toEqual(c2);
  });
});
