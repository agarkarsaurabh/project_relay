/**
 * Overlay Diagnostics.
 *
 * Aggregates diagnostics from overlay subsystems: state machine, metrics, hotkeys.
 */

import type { OverlayDiagnosticsReport, OverlayState } from '../../shared/types/overlay.types';
import type { LoggerService } from '../services/logger.service';
import type { OverlayStateMachine } from './overlay-state-machine';
import type { OverlayMetricsService } from './overlay-metrics.service';
import type { HotkeyManager } from './hotkey-manager';
import { BaseService } from '../services/base.service';

const SOURCE = 'OverlayDiagnostics';

export class OverlayDiagnostics extends BaseService {
  private stateMachine: OverlayStateMachine;
  private metrics: OverlayMetricsService;
  private hotkeyManager: HotkeyManager;

  /** Track visibility */
  private isVisible = false;

  constructor(
    _logger: LoggerService,
    stateMachine: OverlayStateMachine,
    metrics: OverlayMetricsService,
    hotkeyManager: HotkeyManager,
  ) {
    super(SOURCE);
    this.stateMachine = stateMachine;
    this.metrics = metrics;
    this.hotkeyManager = hotkeyManager;
  }

  /**
   * Generate full diagnostics report.
   */
  getDiagnostics(): OverlayDiagnosticsReport {
    return {
      currentState: this.stateMachine.state,
      isVisible: this.isVisible,
      metrics: this.metrics.getMetrics(),
      hotkeyRegistrations: this.hotkeyManager.getRegistrations(),
      lastTransition: this.stateMachine.getLastTransition(),
    };
  }

  /**
   * Get current state.
   */
  getState(): OverlayState {
    return this.stateMachine.state;
  }

  /**
   * Set visibility (tracked for diagnostics).
   */
  setVisible(visible: boolean): void {
    this.isVisible = visible;
  }

  /**
   * Check health.
   */
  isHealthy(): boolean {
    const state = this.stateMachine.state;
    return state !== 'error';
  }

  /**
   * Get health summary.
   */
  getHealth(): { status: 'healthy' | 'degraded' | 'unhealthy'; details: string } {
    const state = this.stateMachine.state;
    if (state === 'error') {
      return { status: 'unhealthy', details: `Overlay in error state` };
    }
    if (state === 'hidden') {
      return { status: 'healthy', details: 'Overlay hidden, ready' };
    }
    return { status: 'healthy', details: `Overlay active: ${state}` };
  }
}
