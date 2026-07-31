/**
 * Event Bus unit tests.
 *
 * Verifies pub/sub, middleware, tracing, and diagnostics.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { EventBus, configureEventBusErrorHandler } from '../../../src/main/events/event-bus';

describe('EventBus', () => {
  let bus: EventBus;

  beforeEach(() => {
    bus = new EventBus();
    configureEventBusErrorHandler(() => {}); // Reset
  });

  it('should emit and receive events', () => {
    const handler = vi.fn();

    bus.on('session:started', handler);
    bus.emit('session:started', { sessionId: 'test-1' });

    expect(handler).toHaveBeenCalledWith({ sessionId: 'test-1' });
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('should support multiple listeners', () => {
    const handler1 = vi.fn();
    const handler2 = vi.fn();

    bus.on('session:started', handler1);
    bus.on('session:started', handler2);
    bus.emit('session:started', { sessionId: 'test-1' });

    expect(handler1).toHaveBeenCalledTimes(1);
    expect(handler2).toHaveBeenCalledTimes(1);
  });

  it('should support unsubscribe', () => {
    const handler = vi.fn();
    const unsubscribe = bus.on('session:started', handler);
    unsubscribe();
    bus.emit('session:started', { sessionId: 'test-1' });

    expect(handler).not.toHaveBeenCalled();
  });

  it('should support once listeners', () => {
    const handler = vi.fn();
    bus.once('session:started', handler);
    bus.emit('session:started', { sessionId: 'test-1' });
    bus.emit('session:started', { sessionId: 'test-2' });

    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('should remove all listeners for an event', () => {
    const handler = vi.fn();
    bus.on('session:started', handler);
    bus.removeAllListeners('session:started');
    bus.emit('session:started', { sessionId: 'test-1' });

    expect(handler).not.toHaveBeenCalled();
  });

  it('should remove all listeners when no event specified', () => {
    const h1 = vi.fn();
    const h2 = vi.fn();
    bus.on('session:started', h1);
    bus.on('transcript:updated', h2);
    bus.removeAllListeners();
    bus.emit('session:started', { sessionId: 'test-1' });
    bus.emit('transcript:updated', { sessionId: 'test-1', segment: {} as never });

    expect(h1).not.toHaveBeenCalled();
    expect(h2).not.toHaveBeenCalled();
  });

  it('should provide listenerCount', () => {
    bus.on('session:started', vi.fn());
    bus.on('transcript:updated', vi.fn());
    bus.on('transcript:updated', vi.fn());

    expect(bus.listenerCount('session:started')).toBe(1);
    expect(bus.listenerCount('transcript:updated')).toBe(2);
    expect(bus.listenerCount('config:changed')).toBe(0);
  });

  it('should track totalListenerCount', () => {
    bus.on('session:started', vi.fn());
    bus.on('session:started', vi.fn());
    bus.on('transcript:updated', vi.fn());

    expect(bus.totalListenerCount).toBe(3);
  });

  it('should handle errors in handlers gracefully', () => {
    const errorHandler = vi.fn();
    configureEventBusErrorHandler(errorHandler);

    const throwingHandler = vi.fn(() => {
      throw new Error('boom');
    });
    const normalHandler = vi.fn();

    bus.on('session:started', throwingHandler);
    bus.on('session:started', normalHandler);
    bus.emit('session:started', { sessionId: 'test-1' });

    expect(throwingHandler).toHaveBeenCalledTimes(1);
    expect(normalHandler).toHaveBeenCalledTimes(1);
    expect(errorHandler).toHaveBeenCalledWith('session:started', expect.any(Error));
  });

  // ─── Middleware ──────────────────────────────────────────────

  it('should run middleware before handlers', () => {
    const order: string[] = [];
    bus.use((_event, _payload, next) => {
      order.push('middleware');
      next();
    });
    bus.on('session:started', () => {
      order.push('handler');
    });
    bus.emit('session:started', { sessionId: 'test-1' });

    expect(order).toEqual(['middleware', 'handler']);
  });

  it('should allow middleware to abort emission', () => {
    const handler = vi.fn();
    bus.use((_event, _payload, _next) => {
      // Don't call _next — abort
    });
    bus.on('session:started', handler);
    bus.emit('session:started', { sessionId: 'test-1' });

    expect(handler).not.toHaveBeenCalled();
  });

  it('should support multiple middleware in order', () => {
    const order: string[] = [];
    bus.use((_event, _payload, next) => {
      order.push('mw1');
      next();
    });
    bus.use((_event, _payload, next) => {
      order.push('mw2');
      next();
    });
    bus.on('session:started', () => {
      order.push('handler');
    });
    bus.emit('session:started', { sessionId: 'test-1' });

    expect(order).toEqual(['mw1', 'mw2', 'handler']);
  });

  // ─── Diagnostics ────────────────────────────────────────────

  it('should provide diagnostics', () => {
    bus.on('session:started', vi.fn());
    bus.on('session:started', vi.fn());
    bus.emit('session:started', { sessionId: 'test-1' });

    const diag = bus.getDiagnostics();
    expect(diag.totalListeners).toBe(2);
    expect(diag.events).toHaveLength(1);
    expect(diag.events[0]!.event).toBe('session:started');
    expect(diag.events[0]!.listenerCount).toBe(2);
    expect(diag.lastTraces.length).toBeGreaterThan(0);
  });
});
