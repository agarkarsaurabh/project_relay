/**
 * Event system convenience barrel.
 *
 * Re-exports types and the singleton EventBus instance for consumers.
 */

// Shared event types
export type { EventMap, EventName, EventHandler } from '../../shared/types/event.types';
export { EVENT_NAMES } from '../../shared/constants/event-names';

// EventBus types (implementation details exposed as types only)
export type { EventTrace, EventBusDiagnostics, EventMiddleware } from './event-bus';

// Singleton EventBus and configuration function
export { eventBus, configureEventBusErrorHandler } from './event-bus';
