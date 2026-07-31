/**
 * Service interface definitions.
 *
 * Base contracts that every service implements.
 * Enables the ServiceContainer to manage lifecycle, health, and dependencies uniformly.
 */

/** Service lifecycle phase */
export type ServicePhase =
  | 'created'
  | 'initializing'
  | 'initialized'
  | 'starting'
  | 'started'
  | 'stopping'
  | 'stopped'
  | 'disposed';

/** Service health status */
export type ServiceHealth = 'healthy' | 'degraded' | 'unhealthy' | 'unknown';

/** Base interface for all services */
export interface IService {
  /** Unique service identifier */
  readonly name: string;

  /** Current lifecycle phase */
  readonly phase: ServicePhase;

  /** Current health status */
  readonly health: ServiceHealth;

  /** Initialize the service. Called after construction, before start. */
  initialize(): Promise<void>;

  /** Start the service. Called after initialization. */
  start(): Promise<void>;

  /** Stop the service. Called during shutdown. */
  stop(): Promise<void>;

  /** Dispose of the service. Final cleanup. */
  dispose(): Promise<void>;
}

/** A service constructor for the DI container */
export interface ServiceConstructor<T extends IService> {
  new (...args: unknown[]): T;
  readonly name?: string;
}

/** Error severity level */
export type ErrorSeverity = 'critical' | 'error' | 'warning' | 'info';

/** Recovery strategy for an error */
export type RecoveryStrategy =
  | 'retry' // Retry the operation
  | 'reset' // Reset the service
  | 'ignore' // Log and continue
  | 'shutdown' // Graceful shutdown
  | 'manual'; // Requires user intervention

/** Typed application error with metadata */
export interface ErrorMetadata {
  severity: ErrorSeverity;
  recovery: RecoveryStrategy;
  userMessage?: string;
  retryable?: boolean;
  source?: string;
}

/** Service health check result */
export interface HealthCheckResult {
  service: string;
  health: ServiceHealth;
  phase: ServicePhase;
  message?: string;
  timestamp: number;
  metadata?: Record<string, unknown>;
}
