/**
 * Overlay Manager.
 *
 * Central orchestrator for the overlay subsystem.
 * Coordinates state machine, hotkeys, window management, and diagnostics.
 * The manager does NOT create windows — that is the WindowService's job.
 * The manager drives state transitions; the renderer reacts to state.
 */

import type { OverlayState } from '../../shared/types/overlay.types';
import type { EventBus } from '../events/event-bus';
import type { LoggerService } from '../services/logger.service';
import type { TranscriptionManager } from '../audio/transcription-manager';
import { BaseService } from '../services/base.service';
import { OverlayStateMachine } from './overlay-state-machine';
import { HotkeyManager } from './hotkey-manager';
import { OverlayMetricsService } from './overlay-metrics.service';
import { OverlayDiagnostics } from './overlay-diagnostics';

const SOURCE = 'OverlayManager';

export class OverlayManager extends BaseService {
  private logger: LoggerService;
  private eventBus: EventBus;
  private transcriptionManager: TranscriptionManager;

  readonly stateMachine: OverlayStateMachine;
  readonly hotkeyManager: HotkeyManager;
  readonly metrics: OverlayMetricsService;
  readonly diagnostics: OverlayDiagnostics;

  /** Timestamp when overlay became visible (for latency measurement) */
  private showTimestamp: number = 0;

  constructor(
    logger: LoggerService,
    eventBus: EventBus,
    transcriptionManager: TranscriptionManager,
  ) {
    super(SOURCE);
    this.logger = logger;
    this.eventBus = eventBus;
    this.transcriptionManager = transcriptionManager;

    // Create sub-services
    this.stateMachine = new OverlayStateMachine(logger, eventBus);
    this.hotkeyManager = new HotkeyManager(logger, eventBus);
    this.metrics = new OverlayMetricsService(logger);
    this.diagnostics = new OverlayDiagnostics(
      logger,
      this.stateMachine,
      this.metrics,
      this.hotkeyManager,
    );
  }

  // ─── Lifecycle ──────────────────────────────────────────────

  /**
   * Initialize overlay subsystem.
   * Registers hotkeys and subscribes to relevant events.
   */
  async initialize(): Promise<void> {
    this.logger.info(SOURCE, 'Initializing overlay subsystem');

    // Register hotkeys
    this.hotkeyManager.registerAll();

    // Listen for hotkey events
    this.eventBus.on('overlay:hotkey-pressed', (payload) => {
      this.handleHotkey(payload.action);
    });

    // Listen for cancel
    this.eventBus.on('overlay:cancel-request', () => {
      this.handleCancel();
    });

    // Listen for audio events to drive state
    this.eventBus.on('audio:recording-started', () => {
      this.transitionTo('listening', 'audio started');
    });

    this.eventBus.on('audio:transcription-started', () => {
      this.transitionTo('transcribing', 'transcription started');
    });

    this.eventBus.on('audio:transcription-completed', () => {
      this.transitionTo('thinking', 'transcript received');
    });

    // Listen for provider events
    this.eventBus.on('overlay:streaming-started', () => {
      this.transitionTo('streaming', 'provider streaming');
    });

    this.eventBus.on('overlay:streaming-complete', () => {
      this.transitionTo('completed', 'streaming done');
    });

    this.eventBus.on('overlay:display-error', () => {
      this.transitionTo('error', 'display error');
    });

    this.logger.info(SOURCE, 'Overlay subsystem initialized');
  }

  // ─── State Management ───────────────────────────────────────

  /**
   * Show the overlay and transition to listening.
   */
  show(): void {
    if (this.stateMachine.state !== 'hidden') return;

    this.showTimestamp = Date.now();
    this.transitionTo('listening', 'user activated');

    try {
      this.eventBus.emit('overlay:shown', {});
    } catch {
      // Best-effort
    }

    this.diagnostics.setVisible(true);
    this.metrics.recordStateTransition();
  }

  /**
   * Start a session: show the overlay and begin transcription.
   * Single source of truth — used by both the session:start IPC handler
   * and the start-session hotkey.
   */
  async startSession(): Promise<void> {
    this.show();

    try {
      await this.transcriptionManager.startSession();
    } catch (error) {
      // Surface the failure to the overlay FSM + renderer so the overlay
      // shows an error instead of lingering in "listening".
      this.setError((error as Error).message);
      throw error;
    }
  }

  /**
   * Hide the overlay and return to hidden state.
   */
  hide(): void {
    if (this.stateMachine.state === 'hidden') return;

    const displayLatency = this.showTimestamp > 0 ? Date.now() - this.showTimestamp : 0;
    if (displayLatency > 0) {
      this.metrics.recordOpen(displayLatency);
    }

    this.transitionTo('hidden', 'user dismissed');
    this.showTimestamp = 0;

    try {
      this.eventBus.emit('overlay:hidden', {});
    } catch {
      // Best-effort
    }

    this.diagnostics.setVisible(false);
    this.metrics.recordStateTransition();
  }

  /**
   * Toggle overlay visibility.
   */
  toggle(): void {
    if (this.stateMachine.state === 'hidden') {
      this.show();
    } else {
      this.hide();
    }
  }

  /**
   * Transition to error state.
   */
  setError(error: string): void {
    this.transitionTo('error', error);

    try {
      this.eventBus.emit('overlay:display-error', {
        error,
        timestamp: Date.now(),
      });
    } catch {
      // Best-effort
    }
  }

  /**
   * Get current state.
   */
  getState(): OverlayState {
    return this.stateMachine.state;
  }

  // ─── Cleanup ────────────────────────────────────────────────

  /**
   * Clean up all overlay resources.
   */
  override async dispose(): Promise<void> {
    this.hotkeyManager.unregisterAll();
    this.stateMachine.reset();
    this.metrics.reset();
    this.showTimestamp = 0;
    super.dispose();
  }

  // ─── Private ────────────────────────────────────────────────

  private transitionTo(state: OverlayState, reason: string): void {
    const success = this.stateMachine.transition(state, reason);
    if (success) {
      this.metrics.recordStateTransition();
    }
  }

  private handleHotkey(action: string): void {
    const startTime = Date.now();

    switch (action) {
      case 'toggle-overlay':
        this.toggle();
        break;
      case 'push-to-talk':
        if (this.stateMachine.state === 'hidden') {
          this.show();
        } else if (this.stateMachine.state === 'listening') {
          this.hide();
        }
        break;
      case 'hide-overlay':
        this.hide();
        break;
      case 'start-session':
        this.startSession().catch((err) => {
          this.logger.error(SOURCE, `Failed to start session from hotkey: ${err}`);
        });
        break;
    }

    this.metrics.recordHotkeyLatency(Date.now() - startTime);
  }

  private handleCancel(): void {
    this.metrics.recordCancellation();

    if (this.stateMachine.state === 'streaming') {
      this.transitionTo('completed', 'user cancelled streaming');
    } else if (this.stateMachine.state === 'thinking') {
      this.transitionTo('hidden', 'user cancelled thinking');
    }

    try {
      this.eventBus.emit('overlay:cancel-request', {});
    } catch {
      // Best-effort
    }
  }
}
