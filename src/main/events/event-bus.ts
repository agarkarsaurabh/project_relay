/**
 * Typed Event Bus.
 *
 * Central pub/sub system for inter-service communication in the main process.
 * Supports middleware, event tracing, and diagnostics.
 *
 * Uses a configurable error handler to avoid direct console usage.
 */

import type { EventMap, EventName, EventHandler } from '../../shared/types/event.types';

// ─── Types ───────────────────────────────────────────────────────

/** Event middleware function */
export type EventMiddleware = (
  event: string,
  payload: unknown,
  next: () => void,
) => void | Promise<void>;

/** Event trace for diagnostics */
export interface EventTrace {
  event: string;
  handlerCount: number;
  durationMs: number;
  timestamp: number;
  traceId: string;
  slow: boolean;
}

/** Event bus diagnostics */
export interface EventBusDiagnostics {
  totalListeners: number;
  events: Array<{ event: string; listenerCount: number }>;
  lastTraces: EventTrace[];
}

// ─── Configuration ───────────────────────────────────────────────

/** Slow handler threshold in ms */
const SLOW_HANDLER_THRESHOLD_MS = 100;

/** Maximum traces to keep */
const MAX_TRACES = 100;

/** Global error handler — fallback to console.error if not configured */
const defaultErrorHandler = (event: string, error: Error): void => {
  console.error(`[EventBus] Error in handler for "${event}":`, error);
};

let errorHandler: (event: string, error: Error) => void = defaultErrorHandler;

let traceCounter = 0;

/**
 * Configure the EventBus error handler.
 * Call once at startup after LoggerService is available.
 */
export function configureEventBusErrorHandler(
  handler: (event: string, error: Error) => void,
): void {
  errorHandler = handler;
}

// ─── EventBus ────────────────────────────────────────────────────

export class EventBus {
  private listeners = new Map<string, Set<EventHandler<unknown>>>();
  private middlewares: EventMiddleware[] = [];
  private traces: EventTrace[] = [];

  /**
   * Subscribe to an event.
   * Returns an unsubscribe function.
   */
  on<E extends EventName>(event: E, handler: EventHandler<EventMap[E]>): () => void {
    let handlers = this.listeners.get(event);
    if (!handlers) {
      handlers = new Set();
      this.listeners.set(event, handlers);
    }

    handlers.add(handler as EventHandler<unknown>);

    return () => {
      handlers.delete(handler as EventHandler<unknown>);
      if (handlers.size === 0) {
        this.listeners.delete(event);
      }
    };
  }

  /**
   * Subscribe to an event, firing only once.
   */
  once<E extends EventName>(event: E, handler: EventHandler<EventMap[E]>): () => void {
    const wrapper: EventHandler<EventMap[E]> = (payload) => {
      unsubscribe();
      handler(payload);
    };
    const unsubscribe = this.on(event, wrapper);
    return unsubscribe;
  }

  /**
   * Add a middleware function.
   * Middleware runs before handlers and can abort emission by not calling next().
   */
  use(middleware: EventMiddleware): void {
    this.middlewares.push(middleware);
  }

  /**
   * Publish an event.
   */
  emit<E extends EventName>(event: E, payload: EventMap[E]): void {
    const traceId = `evt-${++traceCounter}-${Date.now()}`;
    const startTime = performance.now();

    // Run middleware chain
    let middlewareIndex = 0;
    const runMiddleware = (): void => {
      if (middlewareIndex < this.middlewares.length) {
        const mw = this.middlewares[middlewareIndex]!;
        middlewareIndex++;
        try {
          mw(event, payload, runMiddleware);
        } catch (error) {
          const err = error instanceof Error ? error : new Error(String(error));
          errorHandler(event, err);
        }
        return;
      }
      // All middleware passed — emit to handlers
      this.emitToHandlers(event, payload, traceId, startTime);
    };

    runMiddleware();
  }

  /**
   * Emit event to all registered handlers.
   */
  private emitToHandlers(
    event: string,
    payload: unknown,
    traceId: string,
    startTime: number,
  ): void {
    const handlers = this.listeners.get(event);
    if (!handlers || handlers.size === 0) {
      return;
    }

    for (const handler of handlers) {
      try {
        handler(payload);
      } catch (error) {
        const err = error instanceof Error ? error : new Error(String(error));
        errorHandler(event, err);
      }
    }

    // Trace
    const durationMs = performance.now() - startTime;
    const isSlow = durationMs > SLOW_HANDLER_THRESHOLD_MS;
    this.recordTrace(event, handlers.size, durationMs, traceId, isSlow);
  }

  /**
   * Record an event trace for diagnostics.
   */
  private recordTrace(
    event: string,
    handlerCount: number,
    durationMs: number,
    traceId: string,
    slow: boolean,
  ): void {
    this.traces.push({
      event,
      handlerCount,
      durationMs,
      timestamp: Date.now(),
      traceId,
      slow,
    });

    if (this.traces.length > MAX_TRACES) {
      this.traces.shift();
    }
  }

  /**
   * Remove all listeners for a specific event.
   */
  removeAllListeners(event?: EventName): void {
    if (event) {
      this.listeners.delete(event);
    } else {
      this.listeners.clear();
    }
  }

  /**
   * Get the number of listeners for an event.
   */
  listenerCount(event: EventName): number {
    return this.listeners.get(event)?.size ?? 0;
  }

  /**
   * Get total number of listeners across all events.
   */
  get totalListenerCount(): number {
    let count = 0;
    for (const handlers of this.listeners.values()) {
      count += handlers.size;
    }
    return count;
  }

  /**
   * Get diagnostics snapshot.
   */
  getDiagnostics(): EventBusDiagnostics {
    const events: Array<{ event: string; listenerCount: number }> = [];
    for (const [event, handlers] of this.listeners) {
      events.push({ event, listenerCount: handlers.size });
    }
    events.sort((a, b) => b.listenerCount - a.listenerCount);

    return {
      totalListeners: this.totalListenerCount,
      events,
      lastTraces: [...this.traces].reverse(),
    };
  }

  /**
   * Get recent slow events.
   */
  getSlowEvents(minDurationMs = SLOW_HANDLER_THRESHOLD_MS): EventTrace[] {
    return this.traces.filter((t) => t.durationMs >= minDurationMs).reverse();
  }
}

/** Singleton instance */
export const eventBus = new EventBus();
