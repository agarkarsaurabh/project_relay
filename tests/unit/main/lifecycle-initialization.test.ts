/**
 * Lifecycle initialization tests.
 *
 * Regression guard for the "duplicate initialization" bug:
 * factories must construct only — the LifecycleService is the single owner
 * that calls initialize()/start(). A factory that also calls initialize()
 * (the old pattern in main.ts) registers the OverlayManager EventBus
 * listeners twice, so one hotkey press starts two sessions and two Whisper
 * processes.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { EventBus } from '../../../src/main/events/event-bus';
import { OverlayManager } from '../../../src/main/overlay/overlay-manager';
import { ServiceContainer } from '../../../src/main/services/service-container';
import { ApplicationLifecycleService } from '../../../src/main/services/lifecycle.service';

// Mock electron globalShortcut (used by HotkeyManager during initialize)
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

function createMockTranscriptionManager() {
  return {
    startSession: vi.fn().mockResolvedValue(undefined),
    stopSession: vi.fn(),
  };
}

describe('Lifecycle initialization (single ownership)', () => {
  let logger: ReturnType<typeof createMockLogger>;
  let eventBus: EventBus;
  let transcriptionManager: ReturnType<typeof createMockTranscriptionManager>;

  beforeEach(() => {
    vi.clearAllMocks();
    logger = createMockLogger();
    eventBus = new EventBus();
    transcriptionManager = createMockTranscriptionManager();
  });

  /**
   * Mirror main.ts factory wiring (construct only) + lifecycle registration.
   */
  function setupLifecycle(overlayFactory: (container: ServiceContainer) => unknown): {
    lifecycle: ApplicationLifecycleService;
    container: ServiceContainer;
  } {
    const container = new ServiceContainer();
    const lifecycle = new ApplicationLifecycleService(container, logger);

    container.register('transcription-manager', async () => transcriptionManager);
    container.register('overlay-manager', async () => overlayFactory(container));

    lifecycle.register('transcription-manager', 'business');
    lifecycle.register('overlay-manager', 'business', ['transcription-manager']);

    return { lifecycle, container };
  }

  it('registers exactly ONE "overlay:hotkey-pressed" listener with construct-only factories', async () => {
    const { lifecycle } = setupLifecycle(() => {
      // FIXED pattern: factory constructs only, no initialize() call
      return new OverlayManager(logger, eventBus, transcriptionManager as never);
    });

    await lifecycle.start();

    expect(eventBus.listenerCount('overlay:hotkey-pressed')).toBe(1);
  });

  it('one Ctrl+Shift+S (start-session hotkey) starts exactly ONE session', async () => {
    const { lifecycle } = setupLifecycle(
      () => new OverlayManager(logger, eventBus, transcriptionManager as never),
    );

    await lifecycle.start();

    // One hotkey press → one handleHotkey → one startSession
    eventBus.emit('overlay:hotkey-pressed', { action: 'start-session', timestamp: Date.now() });

    expect(transcriptionManager.startSession).toHaveBeenCalledTimes(1);
  });

  it('documents the regression: a factory calling initialize() duplicates the listener', async () => {
    const { lifecycle } = setupLifecycle(() => {
      const manager = new OverlayManager(logger, eventBus, transcriptionManager as never);
      // OLD (buggy) pattern — factory calls initialize() directly
      void manager.initialize();
      return manager;
    });

    await lifecycle.start();

    // Lifecycle ALSO calls initialize() → two listener registrations
    expect(eventBus.listenerCount('overlay:hotkey-pressed')).toBe(2);
  });
});
