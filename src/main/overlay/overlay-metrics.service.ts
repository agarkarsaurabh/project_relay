/**
 * Overlay Metrics Service.
 *
 * Tracks overlay usage metrics: display latency, streaming durations,
 * hotkey latency, render latency, state transitions, and user cancellations.
 */

import type { OverlayMetrics } from '../../shared/types/overlay.types';
import type { LoggerService } from '../services/logger.service';
import { BaseService } from '../services/base.service';

const SOURCE = 'OverlayMetricsService';

/** Maximum entries to keep for latency arrays */
const MAX_LATENCY_ENTRIES = 100;

export class OverlayMetricsService extends BaseService {
  private metrics: OverlayMetrics = {
    openCount: 0,
    averageDisplayLatencyMs: 0,
    streamingDurationsMs: [],
    hotkeyLatenciesMs: [],
    renderLatenciesMs: [],
    stateTransitions: 0,
    userCancellations: 0,
  };

  constructor(_logger: LoggerService) {
    super(SOURCE);
  }

  /** Track overlay open */
  recordOpen(displayLatencyMs: number): void {
    this.metrics.openCount++;
    this.addLatency('averageDisplayLatencyMs', displayLatencyMs);
  }

  /** Track streaming duration */
  recordStreamingComplete(durationMs: number): void {
    this.addToArray('streamingDurationsMs', durationMs);
  }

  /** Track hotkey latency */
  recordHotkeyLatency(latencyMs: number): void {
    this.addToArray('hotkeyLatenciesMs', latencyMs);
  }

  /** Track render latency */
  recordRenderLatency(latencyMs: number): void {
    this.addToArray('renderLatenciesMs', latencyMs);
  }

  /** Track state transition */
  recordStateTransition(): void {
    this.metrics.stateTransitions++;
  }

  /** Track user cancellation */
  recordCancellation(): void {
    this.metrics.userCancellations++;
  }

  /** Get metrics snapshot */
  getMetrics(): OverlayMetrics {
    return { ...this.metrics };
  }

  /** Reset metrics */
  reset(): void {
    this.metrics = {
      openCount: 0,
      averageDisplayLatencyMs: 0,
      streamingDurationsMs: [],
      hotkeyLatenciesMs: [],
      renderLatenciesMs: [],
      stateTransitions: 0,
      userCancellations: 0,
    };
  }

  // ─── Private ────────────────────────────────────────────────

  private addLatency(field: 'averageDisplayLatencyMs', value: number): void {
    const current = this.metrics[field] as number;
    const count = this.metrics.openCount || 1;
    (this.metrics as unknown as Record<string, number>)[field] =
      (current * (count - 1) + value) / count;
  }

  private addToArray(
    field: 'streamingDurationsMs' | 'hotkeyLatenciesMs' | 'renderLatenciesMs',
    value: number,
  ): void {
    const arr = this.metrics[field];
    arr.push(value);
    if (arr.length > MAX_LATENCY_ENTRIES) {
      arr.shift();
    }
  }
}
