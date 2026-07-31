/**
 * Base service class.
 *
 * All services should extend this to get lifecycle, health tracking, and logging.
 */

import type {
  IService,
  ServicePhase,
  ServiceHealth,
  HealthCheckResult,
} from '../../shared/types/service.types';

export abstract class BaseService implements IService {
  public readonly name: string;
  public phase: ServicePhase = 'created';
  public health: ServiceHealth = 'unknown';

  constructor(name: string) {
    this.name = name;
  }

  async initialize(): Promise<void> {
    this.phase = 'initialized';
    this.health = 'healthy';
  }

  async start(): Promise<void> {
    this.phase = 'started';
  }

  async stop(): Promise<void> {
    this.phase = 'stopped';
  }

  async dispose(): Promise<void> {
    this.phase = 'disposed';
    this.health = 'unknown';
  }

  /** Perform a health check. Override in subclasses. */
  async healthCheck(): Promise<HealthCheckResult> {
    return {
      service: this.name,
      health: this.health,
      phase: this.phase,
      timestamp: Date.now(),
    };
  }

  /** Set service health with a message */
  protected setHealth(health: ServiceHealth, _message?: string): void {
    this.health = health;
  }
}
