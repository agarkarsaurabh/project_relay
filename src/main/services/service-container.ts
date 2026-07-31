/**
 * Service Container.
 *
 * Lightweight dependency injection container.
 * Supports singleton registration, lazy resolution, and circular dependency detection.
 *
 * This container is a REGISTRY AND RESOLVER only.
 * It does NOT manage lifecycle transitions (initialize/start/stop/dispose).
 * All lifecycle management is owned by ApplicationLifecycleService.
 */

import { ERROR_CODES, ContainerError } from '../../shared/constants/errors';

/** Service factory function */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type ServiceFactory<T = any> = () => Promise<T>;

/** Resolution stack for circular dependency detection */
let resolutionStack: string[] = [];

export class ServiceContainer {
  /** Registered service factories */
  private factories = new Map<string, ServiceFactory>();

  /** Resolved singleton instances */
  private instances = new Map<string, object>();

  /**
   * Register a service factory.
   * The factory receives the container for dependency resolution.
   */
  register<T>(name: string, factory: ServiceFactory<T>): this {
    if (this.factories.has(name)) {
      return this; // Silently ignore re-registrations
    }

    this.factories.set(name, factory as ServiceFactory);
    return this;
  }

  /**
   * Resolve a service by name.
   * Returns the singleton instance, creating it on first access.
   * Throws ContainerError if a circular dependency is detected.
   */
  async resolve<T>(name: string): Promise<T> {
    // Return existing instance
    const existing = this.instances.get(name);
    if (existing) {
      return existing as T;
    }

    // Circular dependency detection
    if (resolutionStack.includes(name)) {
      const chain = [...resolutionStack, name].join(' → ');
      resolutionStack = [];
      throw new ContainerError(
        ERROR_CODES.DI_CIRCULAR_DEPENDENCY,
        `Circular dependency detected: ${chain}`,
        name,
      );
    }

    // Get factory
    const factory = this.factories.get(name);
    if (!factory) {
      throw new ContainerError(
        ERROR_CODES.DI_SERVICE_NOT_FOUND,
        `Service "${name}" is not registered`,
        name,
      );
    }

    // Resolve
    resolutionStack.push(name);
    try {
      const instance = await factory();
      this.instances.set(name, instance as object);
      return instance as T;
    } catch (error) {
      if (error instanceof ContainerError) throw error;
      throw new ContainerError(
        ERROR_CODES.DI_INITIALIZATION_FAILED,
        `Failed to resolve service "${name}": ${(error as Error).message}`,
        name,
      );
    } finally {
      resolutionStack = resolutionStack.filter((n) => n !== name);
    }
  }

  /**
   * Get a previously resolved service instance synchronously.
   * Returns undefined if the service has not been resolved yet.
   */
  get<T>(name: string): T | undefined {
    return this.instances.get(name) as T | undefined;
  }

  /**
   * Check if a service factory is registered.
   */
  isRegistered(name: string): boolean {
    return this.factories.has(name);
  }

  /**
   * Get all registered service names.
   */
  getRegisteredServices(): string[] {
    return Array.from(this.factories.keys());
  }

  /**
   * Get all resolved (active) service names.
   */
  getActiveServices(): string[] {
    return Array.from(this.instances.keys());
  }

  /**
   * Stop all resolved services in reverse order.
   * Each service must have a stop() method.
   */
  async stopAll(): Promise<void> {
    const names = Array.from(this.instances.keys()).reverse();
    for (const name of names) {
      const service = this.instances.get(name) as { stop?: () => Promise<void> } | undefined;
      if (service?.stop) {
        await service.stop();
      }
    }
  }

  /**
   * Dispose all resolved services in reverse order.
   * Each service must have a dispose() method.
   */
  async disposeAll(): Promise<void> {
    const names = Array.from(this.instances.keys()).reverse();
    for (const name of names) {
      const service = this.instances.get(name) as { dispose?: () => Promise<void> } | undefined;
      if (service?.dispose) {
        await service.dispose();
      }
    }
  }
}
