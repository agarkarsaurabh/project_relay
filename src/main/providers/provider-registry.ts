/**
 * Provider Registry.
 *
 * Factory and registry for creating provider instances.
 * Maps provider names to their constructor functions.
 * New providers are registered here with their capabilities.
 */

import type { IProvider } from './provider.interface';
import type { ProviderName, Capability } from '../../shared/types/provider.types';
import type { CapabilityRegistry } from './capability-registry';
import { ERROR_CODES, AppError } from '../../shared/constants/errors';

/** Provider constructor type */
export type ProviderConstructor = new (...args: unknown[]) => IProvider;

/** Provider factory function */
export type ProviderFactory = () => IProvider;

/** Registered provider entry */
interface ProviderEntry {
  name: ProviderName;
  displayName: string;
  factory: ProviderFactory;
  defaultCapabilities: Capability[];
}

export class ProviderRegistry {
  private entries = new Map<ProviderName, ProviderEntry>();
  private instances = new Map<ProviderName, IProvider>();
  private capabilityRegistry: CapabilityRegistry;

  constructor(capabilityRegistry: CapabilityRegistry) {
    this.capabilityRegistry = capabilityRegistry;
  }

  /**
   * Register a provider factory with its default capabilities.
   */
  register(
    name: ProviderName,
    displayName: string,
    factory: ProviderFactory,
    defaultCapabilities: Capability[],
  ): void {
    if (this.entries.has(name)) {
      throw new AppError(
        ERROR_CODES.PROVIDER_ALREADY_REGISTERED,
        `Provider "${name}" is already registered`,
      );
    }

    this.entries.set(name, {
      name,
      displayName,
      factory,
      defaultCapabilities,
    });
  }

  /**
   * Get a provider instance, creating it if needed.
   */
  get(name: ProviderName): IProvider {
    const instance = this.instances.get(name);
    if (instance) return instance;

    const entry = this.entries.get(name);
    if (!entry) {
      throw new AppError(ERROR_CODES.PROVIDER_NOT_FOUND, `Provider "${name}" is not registered`);
    }

    const provider = entry.factory();
    this.instances.set(name, provider);

    // Register capabilities
    this.capabilityRegistry.register(name, entry.defaultCapabilities);

    return provider;
  }

  /**
   * Check if a provider is registered.
   */
  isRegistered(name: ProviderName): boolean {
    return this.entries.has(name);
  }

  /**
   * Check if a provider has been instantiated.
   */
  isInstantiated(name: ProviderName): boolean {
    return this.instances.has(name);
  }

  /**
   * Get all registered provider names.
   */
  getRegisteredProviders(): ProviderName[] {
    return Array.from(this.entries.keys());
  }

  /**
   * Get all instantiated provider names.
   */
  getActiveProviders(): ProviderName[] {
    return Array.from(this.instances.keys());
  }

  /**
   * Remove a provider instance (for hot-reload/refresh).
   */
  remove(name: ProviderName): void {
    this.instances.delete(name);
    this.capabilityRegistry.unregister(name);
  }

  /**
   * Get the display name for a provider.
   */
  getDisplayName(name: ProviderName): string | undefined {
    return this.entries.get(name)?.displayName;
  }

  /**
   * Dispose all provider instances.
   */
  async disposeAll(): Promise<void> {
    for (const [, instance] of this.instances) {
      try {
        await instance.dispose();
      } catch {
        // Best-effort cleanup
      }
    }
    this.instances.clear();
  }
}
