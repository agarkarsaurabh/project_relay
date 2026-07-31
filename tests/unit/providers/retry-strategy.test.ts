import { describe, it, expect } from 'vitest';
import { RetryStrategy } from '../../../src/main/providers/retry-strategy';

describe('RetryStrategy', () => {
  it('should succeed on first attempt', async () => {
    const strategy = new RetryStrategy();
    const result = await strategy.execute(async () => 'ok');
    expect(result).toBe('ok');
  });

  it('should retry on retryable error', async () => {
    let attempts = 0;
    const strategy = new RetryStrategy({ maxAttempts: 3, baseDelayMs: 10, jitter: 0 });
    const result = await strategy.execute(
      async () => {
        attempts++;
        if (attempts < 3) throw new Error('retryable');
        return 'ok';
      },
      () => true,
    );
    expect(result).toBe('ok');
    expect(attempts).toBe(3);
  });

  it('should not retry non-retryable errors', async () => {
    let attempts = 0;
    const strategy = new RetryStrategy({ maxAttempts: 3, baseDelayMs: 10, jitter: 0 });
    try {
      await strategy.execute(
        async () => {
          attempts++;
          throw new Error('fatal');
        },
        () => false,
      );
    } catch {
      // Expected
    }
    expect(attempts).toBe(1);
  });

  it('should throw after max attempts', async () => {
    let attempts = 0;
    const strategy = new RetryStrategy({ maxAttempts: 2, baseDelayMs: 10, jitter: 0 });
    try {
      await strategy.execute(
        async () => {
          attempts++;
          throw new Error('always fails');
        },
        () => true,
      );
    } catch {
      // Expected
    }
    expect(attempts).toBe(2);
  });

  it('should calculate delay with exponential backoff', () => {
    const strategy = new RetryStrategy({ baseDelayMs: 1000, multiplier: 2, jitter: 0 });

    expect(strategy.calculateDelay(1)).toBe(1000);
    expect(strategy.calculateDelay(2)).toBe(2000);
    expect(strategy.calculateDelay(3)).toBe(4000);
  });

  it('should cap delay at maxDelayMs', () => {
    const strategy = new RetryStrategy({
      baseDelayMs: 1000,
      multiplier: 10,
      maxDelayMs: 5000,
      jitter: 0,
    });

    expect(strategy.calculateDelay(1)).toBe(1000);
    expect(strategy.calculateDelay(2)).toBe(5000);
    expect(strategy.calculateDelay(3)).toBe(5000);
  });

  it('should apply jitter', () => {
    const strategy = new RetryStrategy({ baseDelayMs: 1000, jitter: 0.3 });
    const delay = strategy.calculateDelay(1);
    expect(delay).toBeGreaterThanOrEqual(700);
    expect(delay).toBeLessThanOrEqual(1000);
  });
});
