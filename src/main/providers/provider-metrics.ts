/**
 * Provider Metrics Service.
 *
 * Lightweight metrics tracker for provider requests.
 * Tracks request counts, latency, token usage, and costs.
 * Provider-independent — works with any provider.
 *
 * Memory: Metrics are kept in memory and not persisted.
 * For long-term metrics, persist to disk (Phase 7+).
 */

import type { ProviderName, TokenUsage } from '../../shared/types/provider.types';
import { BaseService } from '../services/base.service';

const SOURCE = 'ProviderMetrics';

/** Per-provider metrics */
interface ProviderMetric {
  /** Total requests made */
  totalRequests: number;

  /** Successful requests */
  successfulRequests: number;

  /** Failed requests */
  failedRequests: number;

  /** Total latency in ms */
  totalLatencyMs: number;

  /** Total retry count */
  totalRetries: number;

  /** Total tokens consumed */
  totalTokens: TokenUsage;

  /** Streaming duration in ms */
  totalStreamingDurationMs: number;

  /** Last successful request timestamp */
  lastSuccessfulRequest: number | null;

  /** Last failed request timestamp */
  lastFailedRequest: number | null;

  /** Estimated total cost in USD */
  estimatedCostUsd: number;
}

/** Aggregated metrics */
export interface MetricsSnapshot {
  /** Per-provider metrics */
  byProvider: Record<ProviderName, ProviderMetric>;

  /** Global totals */
  totals: {
    requests: number;
    successes: number;
    failures: number;
    retries: number;
    tokens: TokenUsage;
    estimatedCostUsd: number;
  };

  /** Snapshot timestamp */
  timestamp: number;
}

/** Default empty metric */
function emptyMetric(): ProviderMetric {
  return {
    totalRequests: 0,
    successfulRequests: 0,
    failedRequests: 0,
    totalLatencyMs: 0,
    totalRetries: 0,
    totalTokens: { promptTokens: 0, completionTokens: 0 },
    totalStreamingDurationMs: 0,
    lastSuccessfulRequest: null,
    lastFailedRequest: null,
    estimatedCostUsd: 0,
  };
}

export class ProviderMetricsService extends BaseService {
  private metrics: Record<string, ProviderMetric> = {};

  constructor() {
    super(SOURCE);
  }

  /** Record a request started */
  recordRequestStarted(_provider: ProviderName, _requestId: string): void {
    this.getMetric(_provider).totalRequests++;
  }

  /** Record a successful request */
  recordRequestSuccess(
    provider: ProviderName,
    _requestId: string,
    latencyMs: number,
    usage?: TokenUsage,
    costUsd?: number,
  ): void {
    const metric = this.getMetric(provider);
    metric.successfulRequests++;
    metric.totalLatencyMs += latencyMs;
    metric.lastSuccessfulRequest = Date.now();

    if (usage) {
      metric.totalTokens.promptTokens += usage.promptTokens;
      metric.totalTokens.completionTokens += usage.completionTokens;
    }

    if (costUsd !== undefined) {
      metric.estimatedCostUsd += costUsd;
    }
  }

  /** Record a failed request */
  recordRequestFailure(provider: ProviderName): void {
    const metric = this.getMetric(provider);
    metric.failedRequests++;
    metric.lastFailedRequest = Date.now();
  }

  /** Record a retry */
  recordRetry(provider: ProviderName): void {
    this.getMetric(provider).totalRetries++;
  }

  /** Record streaming duration */
  recordStreamingDuration(provider: ProviderName, durationMs: number): void {
    this.getMetric(provider).totalStreamingDurationMs += durationMs;
  }

  /** Get metrics for a specific provider */
  getProviderMetrics(provider: ProviderName): Readonly<ProviderMetric> {
    return { ...this.getMetric(provider) };
  }

  /** Get average latency for a provider */
  getAverageLatency(provider: ProviderName): number {
    const metric = this.getMetric(provider);
    if (metric.successfulRequests === 0) return 0;
    return Math.round(metric.totalLatencyMs / metric.successfulRequests);
  }

  /** Get success rate for a provider */
  getSuccessRate(provider: ProviderName): number {
    const metric = this.getMetric(provider);
    if (metric.totalRequests === 0) return 0;
    return metric.successfulRequests / metric.totalRequests;
  }

  /** Get a full snapshot of all metrics */
  getSnapshot(): MetricsSnapshot {
    const totals: MetricsSnapshot['totals'] = {
      requests: 0,
      successes: 0,
      failures: 0,
      retries: 0,
      tokens: { promptTokens: 0, completionTokens: 0 },
      estimatedCostUsd: 0,
    };

    const byProvider = {} as Record<ProviderName, ProviderMetric>;

    for (const [name, metric] of Object.entries(this.metrics)) {
      byProvider[name as ProviderName] = { ...metric };
      totals.requests += metric.totalRequests;
      totals.successes += metric.successfulRequests;
      totals.failures += metric.failedRequests;
      totals.retries += metric.totalRetries;
      totals.tokens.promptTokens += metric.totalTokens.promptTokens;
      totals.tokens.completionTokens += metric.totalTokens.completionTokens;
      totals.estimatedCostUsd += metric.estimatedCostUsd;
    }

    return {
      byProvider,
      totals,
      timestamp: Date.now(),
    };
  }

  /** Reset all metrics */
  reset(): void {
    this.metrics = {};
  }

  // ─── Private ────────────────────────────────────────────────

  private getMetric(provider: ProviderName): ProviderMetric {
    if (!this.metrics[provider]) {
      this.metrics[provider] = emptyMetric();
    }
    return this.metrics[provider]!;
  }
}
