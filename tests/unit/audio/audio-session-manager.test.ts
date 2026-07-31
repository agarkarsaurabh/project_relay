import { describe, it, expect, beforeEach } from 'vitest';
import { AudioSessionManager } from '../../../src/main/audio/audio-session-manager';
import type { AudioCaptureConfig } from '../../../src/shared/types/audio.types';

const DEFAULT_CONFIG: AudioCaptureConfig = {
  source: 'microphone',
  sampleRate: 16_000,
  channels: 1,
  chunkDurationMs: 30,
};

function createMockDeps() {
  const events: Array<{ event: string; data: unknown }> = [];
  return {
    events,
    logger: { info: () => {}, warn: () => {}, error: () => {}, debug: () => {} } as never,
    eventBus: {
      emit: (event: string, data: unknown) => {
        events.push({ event, data });
      },
    } as never,
  };
}

describe('AudioSessionManager', () => {
  let deps: ReturnType<typeof createMockDeps>;
  let manager: AudioSessionManager;

  beforeEach(() => {
    deps = createMockDeps();
    manager = new AudioSessionManager(deps.logger, deps.eventBus);
  });

  it('should start a session', () => {
    const session = manager.startSession(DEFAULT_CONFIG);

    expect(session.sessionId).toBeDefined();
    expect(session.state).toBe('listening');
    expect(session.chunksCaptured).toBe(0);
    expect(manager.hasActiveSession()).toBe(true);
  });

  it('should record chunks', () => {
    manager.startSession(DEFAULT_CONFIG);
    manager.recordChunk(100);
    manager.recordChunk(50);

    const session = manager.getSession();
    expect(session?.chunksCaptured).toBe(2);
    expect(session?.totalDurationMs).toBe(150);
  });

  it('should add segments', () => {
    manager.startSession(DEFAULT_CONFIG);
    manager.addSegment({
      id: 's1',
      text: 'Hello',
      isPartial: false,
      timestamp: Date.now(),
      confidence: 0.9,
    });

    const session = manager.getSession();
    expect(session?.segments).toHaveLength(1);
  });

  it('should update state', () => {
    manager.startSession(DEFAULT_CONFIG);
    manager.setState('transcribing');

    expect(manager.getSession()?.state).toBe('transcribing');
  });

  it('should stop session and return it', () => {
    manager.startSession(DEFAULT_CONFIG);
    manager.recordChunk(100);

    const ended = manager.stopSession();
    expect(ended).not.toBeNull();
    expect(ended?.totalDurationMs).toBe(100);
    expect(manager.hasActiveSession()).toBe(false);
    expect(manager.getSession()).toBeNull();
  });

  it('should return null when stopping no session', () => {
    expect(manager.stopSession()).toBeNull();
  });

  it('should emit recording-started event', () => {
    manager.startSession(DEFAULT_CONFIG);

    const event = deps.events.find((e) => e.event === 'audio:recording-started');
    expect(event).toBeDefined();
  });

  it('should emit recording-stopped event', () => {
    manager.startSession(DEFAULT_CONFIG);
    manager.stopSession();

    const event = deps.events.find((e) => e.event === 'audio:recording-stopped');
    expect(event).toBeDefined();
  });

  it('should auto-stop previous session when starting new one', () => {
    manager.startSession(DEFAULT_CONFIG);
    manager.startSession(DEFAULT_CONFIG);

    // Should have started and stopped one, then started another
    const stoppedEvents = deps.events.filter((e) => e.event === 'audio:recording-stopped');
    expect(stoppedEvents.length).toBeGreaterThanOrEqual(1);
  });

  it('should get session ID', () => {
    expect(manager.getSessionId()).toBeNull();
    manager.startSession(DEFAULT_CONFIG);
    expect(manager.getSessionId()).toBeDefined();
  });
});
