import { describe, it, expect, beforeEach } from 'vitest';
import { ProviderMetricsService } from '../../../src/main/providers/provider-metrics';

describe('ProviderMetricsService', () => {
  let metrics: ProviderMetricsService;

  beforeEach(() => {
    metrics = new ProviderMetricsService();
  });

  it('should track request counts', () => {
    metrics.recordRequestStarted('openai-compatible', 'req-1');
    metrics.recordRequestStarted('openai-compatible', 'req-2');
    metrics.recordRequestSuccess('openai-compatible', 'req-1', 100);

    const snapshot = metrics.getSnapshot();
    expect(snapshot.totals.requests).toBe(2);
    expect(snapshot.totals.successes).toBe(1);
    expect(snapshot.totals.failures).toBe(0);
  });

  it('should track failures', () => {
    metrics.recordRequestStarted('gemini', 'req-1');
    metrics.recordRequestFailure('gemini');

    const snapshot = metrics.getSnapshot();
    expect(snapshot.totals.failures).toBe(1);
  });

  it('should calculate average latency', () => {
    metrics.recordRequestStarted('openai-compatible', 'req-1');
    metrics.recordRequestSuccess('openai-compatible', 'req-1', 100);
    metrics.recordRequestStarted('openai-compatible', 'req-2');
    metrics.recordRequestSuccess('openai-compatible', 'req-2', 300);

    expect(metrics.getAverageLatency('openai-compatible')).toBe(200);
  });

  it('should calculate success rate', () => {
    metrics.recordRequestStarted('a', 'r1');
    metrics.recordRequestSuccess('a', 'r1', 10);
    metrics.recordRequestStarted('a', 'r2');
    metrics.recordRequestFailure('a');

    expect(metrics.getSuccessRate('a')).toBe(0.5);
  });

  it('should track retries', () => {
    metrics.recordRetry('openai-compatible');
    metrics.recordRetry('openai-compatible');

    expect(metrics.getSnapshot().totals.retries).toBe(2);
  });

  it('should track token usage', () => {
    metrics.recordRequestStarted('a', 'r1');
    metrics.recordRequestSuccess('a', 'r1', 10, { promptTokens: 100, completionTokens: 50 });

    const snapshot = metrics.getSnapshot();
    expect(snapshot.totals.tokens.promptTokens).toBe(100);
    expect(snapshot.totals.tokens.completionTokens).toBe(50);
  });

  it('should track estimated cost', () => {
    metrics.recordRequestStarted('a', 'r1');
    metrics.recordRequestSuccess('a', 'r1', 10, undefined, 0.05);

    expect(metrics.getSnapshot().totals.estimatedCostUsd).toBeCloseTo(0.05);
  });

  it('should return 0 for unused providers', () => {
    expect(metrics.getAverageLatency('nonexistent')).toBe(0);
    expect(metrics.getSuccessRate('nonexistent')).toBe(0);
    expect(metrics.getSnapshot().totals.requests).toBe(0);
  });

  it('should reset metrics', () => {
    metrics.recordRequestStarted('a', 'r1');
    metrics.reset();

    expect(metrics.getSnapshot().totals.requests).toBe(0);
  });
});
