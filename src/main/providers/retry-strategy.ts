/**
 * Retry Strategy.
 *
 * Configurable retry with exponential backoff and jitter.
 * Used by ProviderManager to retry failed requests.
 *
 * Supports:
 * - Exponential backoff with configurable multiplier
 * - Full jitter to prevent thundering herd
 * - Max attempts and max delay
 * - Per-request configuration override
 */

import type { RetryConfig } from '../../shared/types/provider.types';

/** Default retry configuration */
const DEFAULT_CONFIG: RetryConfig = {
  maxAttempts: 3,
  baseDelayMs: 1000,
  maxDelayMs: 30000,
  multiplier: 2,
  jitter: 0.3,
};

/**
 * Retry strategy with exponential backoff.
 */
export class RetryStrategy {
  private config: RetryConfig;

  constructor(config?: Partial<RetryConfig>) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /**
   * Execute a function with retry logic.
   * Returns the result on success, or throws the last error on failure.
   *
   * @param fn - The async function to retry
   * @param isRetryable - Optional function to determine if an error is retryable
   * @param overrides - Optional per-call config overrides
   */
  async execute<T>(
    fn: () => Promise<T>,
    isRetryable?: (error: Error) => boolean,
    overrides?: Partial<RetryConfig>,
  ): Promise<T> {
    const config = { ...this.config, ...overrides };
    let lastError: Error | undefined;

    for (let attempt = 1; attempt <= config.maxAttempts; attempt++) {
      try {
        return await fn();
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));

        // Don't retry if not retryable
        if (isRetryable && !isRetryable(lastError)) {
          throw lastError;
        }

        // Don't retry on last attempt
        if (attempt === config.maxAttempts) {
          throw lastError;
        }

        // Calculate delay with exponential backoff and jitter
        const delay = this.calculateDelay(attempt, config);

        // Wait before retrying
        await this.sleep(delay);
      }
    }

    // This should never be reached, but TypeScript needs it
    throw lastError ?? new Error('Retry failed: no error recorded');
  }

  /**
   * Calculate delay for a given attempt number.
   * delay = min(baseDelayMs * multiplier^(attempt-1), maxDelayMs)
   * Then apply jitter.
   */
  calculateDelay(attempt: number, config?: Partial<RetryConfig>): number {
    const cfg = { ...this.config, ...config };

    // Exponential backoff
    const exponentialDelay = cfg.baseDelayMs * Math.pow(cfg.multiplier, attempt - 1);

    // Cap at max delay
    const cappedDelay = Math.min(exponentialDelay, cfg.maxDelayMs);

    // Apply jitter: delay * (1 - jitter * random)
    // With jitter=0.3, delay varies from 70% to 100% of the calculated value
    const jitterRange = cappedDelay * cfg.jitter;
    const jitterAmount = Math.random() * jitterRange;

    return Math.round(cappedDelay - jitterAmount);
  }

  /**
   * Sleep for the specified number of milliseconds.
   * Returns a promise that resolves after the delay.
   */
  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Get the retry configuration.
   */
  getConfig(): Readonly<RetryConfig> {
    return { ...this.config };
  }
}
