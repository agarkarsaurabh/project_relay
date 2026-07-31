/**
 * OverlayStateMachine tests.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { OverlayStateMachine } from '../../../src/main/overlay/overlay-state-machine';

function createMockLogger() {
  return {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  };
}

function createMockEventBus() {
  return {
    emit: vi.fn(),
    on: vi.fn(),
    once: vi.fn(),
    use: vi.fn(),
  };
}

describe('OverlayStateMachine', () => {
  let sm: OverlayStateMachine;

  beforeEach(() => {
    sm = new OverlayStateMachine(createMockLogger() as never, createMockEventBus() as never);
  });

  it('initializes to hidden state', () => {
    expect(sm.state).toBe('hidden');
  });

  it('transitions from hidden to listening', () => {
    expect(sm.transition('listening', 'user activated')).toBe(true);
    expect(sm.state).toBe('listening');
  });

  it('rejects invalid transitions', () => {
    // hidden → streaming is not allowed
    expect(sm.transition('streaming', 'invalid')).toBe(false);
    expect(sm.state).toBe('hidden');
  });

  it('allows full lifecycle: hidden → listening → transcribing → thinking → streaming → completed → hidden', () => {
    expect(sm.transition('listening', 'start')).toBe(true);
    expect(sm.state).toBe('listening');

    expect(sm.transition('transcribing', 'audio')).toBe(true);
    expect(sm.state).toBe('transcribing');

    expect(sm.transition('thinking', 'prompt')).toBe(true);
    expect(sm.state).toBe('thinking');

    expect(sm.transition('streaming', 'provider')).toBe(true);
    expect(sm.state).toBe('streaming');

    expect(sm.transition('completed', 'done')).toBe(true);
    expect(sm.state).toBe('completed');

    expect(sm.transition('hidden', 'dismiss')).toBe(true);
    expect(sm.state).toBe('hidden');
  });

  it('allows error from any active state', () => {
    sm.transition('listening', 'start');
    expect(sm.transition('error', 'fail')).toBe(true);
    expect(sm.state).toBe('error');
  });

  it('allows recovery from error to hidden', () => {
    sm.transition('listening', 'start');
    sm.transition('error', 'fail');
    expect(sm.transition('hidden', 'recovery')).toBe(true);
    expect(sm.state).toBe('hidden');
  });

  it('allows recovery from error to listening', () => {
    sm.transition('listening', 'start');
    sm.transition('error', 'fail');
    expect(sm.transition('listening', 'retry')).toBe(true);
    expect(sm.state).toBe('listening');
  });

  it('records transition history', () => {
    sm.transition('listening', 'start');
    sm.transition('transcribing', 'audio');

    const history = sm.getHistory();
    expect(history).toHaveLength(2);
    expect(history[0]).toMatchObject({ from: 'hidden', to: 'listening' });
    expect(history[1]).toMatchObject({ from: 'listening', to: 'transcribing' });
  });

  it('limits history to maxHistory', () => {
    // Fill history beyond max (50)
    for (let i = 0; i < 60; i++) {
      sm.transition('listening', 'test');
      sm.transition('hidden', 'test');
    }
    expect(sm.getHistory().length).toBeLessThanOrEqual(50);
  });

  it('canTransition checks validity', () => {
    expect(sm.canTransition('listening')).toBe(true);
    expect(sm.canTransition('streaming')).toBe(false);
  });

  it('forceState bypasses rules', () => {
    sm.forceState('streaming');
    expect(sm.state).toBe('streaming');
  });

  it('reset clears state and history', () => {
    sm.transition('listening', 'start');
    sm.transition('error', 'fail');
    sm.reset();
    expect(sm.state).toBe('hidden');
    expect(sm.getHistory()).toHaveLength(0);
  });

  it('getLastTransition returns null when empty', () => {
    expect(sm.getLastTransition()).toBeNull();
  });

  it('getLastTransition returns last entry', () => {
    sm.transition('listening', 'start');
    sm.transition('transcribing', 'audio');
    const last = sm.getLastTransition();
    expect(last?.from).toBe('listening');
    expect(last?.to).toBe('transcribing');
  });

  it('emits EventBus event on transition', () => {
    const eventBus = createMockEventBus();
    const sm2 = new OverlayStateMachine(createMockLogger() as never, eventBus as never);
    sm2.transition('listening', 'start');
    expect(eventBus.emit).toHaveBeenCalledWith(
      'overlay:state-changed',
      expect.objectContaining({
        from: 'hidden',
        to: 'listening',
      }),
    );
  });
});
