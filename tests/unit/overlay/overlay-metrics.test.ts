/**
 * OverlayMetricsService tests.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { OverlayMetricsService } from '../../../src/main/overlay/overlay-metrics.service';

function createMockLogger() {
  return {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  };
}

describe('OverlayMetricsService', () => {
  let metrics: OverlayMetricsService;

  beforeEach(() => {
    metrics = new OverlayMetricsService(createMockLogger() as never);
  });

  it('initializes with zero metrics', () => {
    const m = metrics.getMetrics();
    expect(m.openCount).toBe(0);
    expect(m.stateTransitions).toBe(0);
    expect(m.userCancellations).toBe(0);
    expect(m.streamingDurationsMs).toHaveLength(0);
  });

  it('records open with display latency', () => {
    metrics.recordOpen(50);
    metrics.recordOpen(100);
    const m = metrics.getMetrics();
    expect(m.openCount).toBe(2);
    expect(m.averageDisplayLatencyMs).toBe(75);
  });

  it('records streaming duration', () => {
    metrics.recordStreamingComplete(1000);
    metrics.recordStreamingComplete(2000);
    const m = metrics.getMetrics();
    expect(m.streamingDurationsMs).toEqual([1000, 2000]);
  });

  it('records hotkey latency', () => {
    metrics.recordHotkeyLatency(10);
    metrics.recordHotkeyLatency(20);
    const m = metrics.getMetrics();
    expect(m.hotkeyLatenciesMs).toEqual([10, 20]);
  });

  it('records render latency', () => {
    metrics.recordRenderLatency(5);
    const m = metrics.getMetrics();
    expect(m.renderLatenciesMs).toEqual([5]);
  });

  it('records state transitions', () => {
    metrics.recordStateTransition();
    metrics.recordStateTransition();
    metrics.recordStateTransition();
    expect(metrics.getMetrics().stateTransitions).toBe(3);
  });

  it('records cancellations', () => {
    metrics.recordCancellation();
    expect(metrics.getMetrics().userCancellations).toBe(1);
  });

  it('resets all metrics', () => {
    metrics.recordOpen(50);
    metrics.recordStreamingComplete(1000);
    metrics.recordCancellation();
    metrics.reset();
    const m = metrics.getMetrics();
    expect(m.openCount).toBe(0);
    expect(m.streamingDurationsMs).toHaveLength(0);
    expect(m.userCancellations).toBe(0);
  });

  it('limits latency arrays to MAX_LATENCY_ENTRIES', () => {
    // Add 150 entries
    for (let i = 0; i < 150; i++) {
      metrics.recordStreamingComplete(i);
    }
    const m = metrics.getMetrics();
    expect(m.streamingDurationsMs.length).toBeLessThanOrEqual(100);
  });
});
