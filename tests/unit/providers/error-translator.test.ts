import { describe, it, expect } from 'vitest';
import {
  translateProviderError,
  isRetryableError,
} from '../../../src/main/providers/error-translator';
import { AppError } from '../../../src/shared/constants/errors';

describe('translateProviderError', () => {
  it('should pass through AppError', () => {
    const original = new AppError('PROVIDER_AUTH_FAILED', 'test');
    const translated = translateProviderError(original, 'test-provider');
    expect(translated).toBe(original);
  });

  it('should translate HTTP 401 to auth error', () => {
    const error = new Error('Unauthorized');
    (error as unknown as { status: number }).status = 401;
    const translated = translateProviderError(error, 'openai');
    expect(translated.message).toContain('openai');
    expect(translated.message).toContain('401');
  });

  it('should translate HTTP 429 to rate limit', () => {
    const error = new Error('Rate limited');
    (error as unknown as { status: number }).status = 429;
    const translated = translateProviderError(error, 'gemini');
    expect(translated.message).toContain('gemini');
  });

  it('should translate network errors', () => {
    const error = new Error('fetch failed');
    const translated = translateProviderError(error, 'omniroute');
    expect(translated.message).toContain('Network error');
  });

  it('should translate timeout errors', () => {
    const error = new Error('Request timed out');
    error.name = 'TimeoutError';
    const translated = translateProviderError(error, 'openai');
    expect(translated.message).toContain('timed out');
  });

  it('should translate abort errors', () => {
    const error = new Error('Aborted');
    error.name = 'AbortError';
    const translated = translateProviderError(error, 'openai');
    expect(translated.message).toContain('cancelled');
  });

  it('should translate unknown errors', () => {
    const translated = translateProviderError('unknown string error', 'test');
    expect(translated.message).toContain('test');
  });
});

describe('isRetryableError', () => {
  it('should mark HTTP 429 as retryable', () => {
    const error = new Error('Rate limited');
    (error as unknown as { status: number }).status = 429;
    expect(isRetryableError(error)).toBe(true);
  });

  it('should mark HTTP 401 as non-retryable', () => {
    const error = new Error('Unauthorized');
    (error as unknown as { status: number }).status = 401;
    expect(isRetryableError(error)).toBe(false);
  });

  it('should mark network errors as retryable', () => {
    expect(isRetryableError(new Error('fetch failed'))).toBe(true);
  });

  it('should mark abort errors as non-retryable', () => {
    const error = new Error('Aborted');
    error.name = 'AbortError';
    expect(isRetryableError(error)).toBe(false);
  });

  it('should mark AppError with retryable=true', () => {
    const error = new AppError('PROVIDER_RATE_LIMITED', 'test');
    expect(isRetryableError(error)).toBe(true);
  });

  it('should mark AppError with retryable=false', () => {
    const error = new AppError('PROVIDER_AUTH_FAILED', 'test');
    expect(isRetryableError(error)).toBe(false);
  });
});
