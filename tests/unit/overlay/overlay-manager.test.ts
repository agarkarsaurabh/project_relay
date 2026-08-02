/**
 * OverlayManager tests.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { OverlayManager } from '../../../src/main/overlay/overlay-manager';

// Mock electron globalShortcut
vi.mock('electron', () => ({
  globalShortcut: {
    register: vi.fn(() => true),
    unregister: vi.fn(),
    unregisterAll: vi.fn(),
  },
}));

function createMockLogger() {
  return {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  };
}

function createMockEventBus() {
  const listeners: Record<string, ((payload: unknown) => void)[]> = {};
  return {
    emit: vi.fn(),
    on: vi.fn((event: string, handler: (payload: unknown) => void) => {
      if (!listeners[event]) listeners[event] = [];
      listeners[event].push(handler);
      return vi.fn();
    }),
    once: vi.fn(),
    use: vi.fn(),
    // Helper to trigger events in tests
    _trigger: (event: string, payload: unknown) => {
      listeners[event]?.forEach((h) => h(payload));
    },
  };
}

function createMockTranscriptionManager() {
  return {
    startSession: vi.fn().mockResolvedValue(undefined),
    stopSession: vi.fn(),
  };
}

describe('OverlayManager', () => {
  let manager: OverlayManager;
  let eventBus: ReturnType<typeof createMockEventBus>;

  beforeEach(() => {
    vi.clearAllMocks();
    eventBus = createMockEventBus();
    manager = new OverlayManager(
      createMockLogger() as never,
      eventBus as never,
      createMockTranscriptionManager() as never,
    );
  });

  it('initializes to hidden state', () => {
    expect(manager.getState()).toBe('hidden');
  });

  it('show transitions to listening', () => {
    manager.show();
    expect(manager.getState()).toBe('listening');
  });

  it('hide transitions to hidden', () => {
    manager.show();
    manager.hide();
    expect(manager.getState()).toBe('hidden');
  });

  it('toggle shows when hidden', () => {
    manager.toggle();
    expect(manager.getState()).toBe('listening');
  });

  it('toggle hides when visible', () => {
    manager.show();
    manager.toggle();
    expect(manager.getState()).toBe('hidden');
  });

  it('emits overlay:shown event', () => {
    manager.show();
    expect(eventBus.emit).toHaveBeenCalledWith('overlay:shown', {});
  });

  it('emits overlay:hidden event', () => {
    manager.show();
    manager.hide();
    expect(eventBus.emit).toHaveBeenCalledWith('overlay:hidden', {});
  });

  it('setError transitions to error', () => {
    manager.show();
    manager.setError('test error');
    expect(manager.getState()).toBe('error');
  });

  it('tracks metrics', () => {
    manager.show();
    manager.hide();
    const metrics = manager.metrics.getMetrics();
    // openCount is only incremented when displayLatency > 0
    // In fast tests, show→hide may be 0ms, so openCount may be 0
    expect(metrics.stateTransitions).toBeGreaterThanOrEqual(2);
  });

  it('records cancellation', () => {
    manager.show();
    // Transition to streaming state for cancellation to make sense
    manager.stateMachine.transition('transcribing', 'test');
    manager.stateMachine.transition('thinking', 'test');
    manager.stateMachine.transition('streaming', 'test');

    // Cancel via hotkey would trigger handleCancel
    manager.metrics.recordCancellation();
    const metrics = manager.metrics.getMetrics();
    expect(metrics.userCancellations).toBe(1);
  });

  it('hotkey-pressed event triggers toggle', async () => {
    const handlerCalls: Record<string, (payload: unknown) => void> = {};
    eventBus.on.mockImplementation((event: string, handler: (payload: unknown) => void) => {
      handlerCalls[event] = handler;
    });

    await manager.initialize();

    // Invoke the hotkey handler directly
    expect(handlerCalls['overlay:hotkey-pressed']).toBeDefined();
    handlerCalls['overlay:hotkey-pressed']({ action: 'toggle-overlay', timestamp: Date.now() });
    expect(manager.getState()).toBe('listening');
  });

  it('startSession transitions FSM to error and emits display-error when transcription fails', async () => {
    // Simulate whisper startup failure (e.g. ModuleNotFoundError)
    const failingTranscription = createMockTranscriptionManager();
    (failingTranscription.startSession as ReturnType<typeof vi.fn>).mockRejectedValue(
      new Error('Whisper sidecar failed to start'),
    );
    manager = new OverlayManager(
      createMockLogger() as never,
      eventBus as never,
      failingTranscription as never,
    );

    await expect(manager.startSession()).rejects.toThrow('Whisper sidecar failed to start');

    // Overlay must not linger in "listening" — it reports the error
    expect(manager.getState()).toBe('error');
    expect(eventBus.emit).toHaveBeenCalledWith(
      'overlay:display-error',
      expect.objectContaining({ error: 'Whisper sidecar failed to start' }),
    );
  });

  it('audio:recording-started transitions to listening via EventBus', async () => {
    // Instead of relying on mock _trigger, test the EventBus wiring directly
    const handlerCalls: unknown[] = [];
    eventBus.on.mockImplementation((event: string, handler: (payload: unknown) => void) => {
      if (event === 'audio:recording-started') {
        // Store the real handler for direct invocation
        handlerCalls.push(handler);
      }
    });

    await manager.initialize();

    // Invoke the registered handler directly
    expect(handlerCalls.length).toBe(1);
    (handlerCalls[0] as () => void)();
    expect(manager.getState()).toBe('listening');
  });

  it('dispose cleans up', () => {
    manager.show();
    manager.dispose();
    expect(manager.getState()).toBe('hidden');
  });

  it('diagnostics report includes state and metrics', () => {
    manager.show();
    const diag = manager.diagnostics.getDiagnostics();
    expect(diag.currentState).toBe('listening');
    expect(diag.metrics.stateTransitions).toBeGreaterThanOrEqual(1);
  });
});
