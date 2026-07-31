/**
 * Overlay State Machine.
 *
 * Finite state machine for overlay visibility and interaction states.
 * Enforces valid transitions and tracks history for diagnostics.
 */

import {
  OVERLAY_TRANSITIONS,
  type OverlayState,
  type OverlayTransition,
} from '../../shared/types/overlay.types';
import type { EventBus } from '../events/event-bus';
import type { LoggerService } from '../services/logger.service';
import { BaseService } from '../services/base.service';

const SOURCE = 'OverlayStateMachine';

export class OverlayStateMachine extends BaseService {
  private logger: LoggerService;
  private eventBus: EventBus;

  /** Current state */
  private _state: OverlayState = 'hidden';

  /** State transition history (ring buffer) */
  private history: OverlayTransition[] = [];
  private readonly maxHistory = 50;

  constructor(logger: LoggerService, eventBus: EventBus) {
    super(SOURCE);
    this.logger = logger;
    this.eventBus = eventBus;
  }

  /** Get current state */
  get state(): OverlayState {
    return this._state;
  }

  /**
   * Attempt a state transition.
   * Returns true if the transition was valid and applied.
   */
  transition(to: OverlayState, reason?: string): boolean {
    const from = this._state;
    const allowed = OVERLAY_TRANSITIONS[from];

    if (!allowed || !allowed.includes(to)) {
      this.logger.warn(SOURCE, `Invalid transition: ${from} → ${to} (rejected)`);
      return false;
    }

    this._state = to;
    const transition: OverlayTransition = {
      from,
      to,
      timestamp: Date.now(),
      reason,
    };

    // Track history
    this.history.push(transition);
    if (this.history.length > this.maxHistory) {
      this.history.shift();
    }

    this.logger.info(SOURCE, `State: ${from} → ${to}${reason ? ` (${reason})` : ''}`);

    // Emit typed event
    try {
      this.eventBus.emit('overlay:state-changed', {
        from,
        to,
        timestamp: transition.timestamp,
      });
    } catch {
      // Best-effort
    }

    return true;
  }

  /**
   * Force reset to a state (bypasses transition rules).
   * Use only for initialization or error recovery.
   */
  forceState(state: OverlayState): void {
    const previous = this._state;
    this._state = state;
    this.logger.warn(SOURCE, `Force state: ${previous} → ${state}`);
  }

  /**
   * Get transition history.
   */
  getHistory(): OverlayTransition[] {
    return [...this.history];
  }

  /**
   * Get last transition.
   */
  getLastTransition(): OverlayTransition | null {
    return this.history[this.history.length - 1] ?? null;
  }

  /**
   * Check if a transition is valid from current state.
   */
  canTransition(to: OverlayState): boolean {
    const allowed = OVERLAY_TRANSITIONS[this._state];
    return allowed?.includes(to) ?? false;
  }

  /**
   * Reset to hidden state.
   */
  reset(): void {
    this._state = 'hidden';
    this.history = [];
  }
}
