/**
 * Capability Registry.
 *
 * Tracks which capabilities each provider supports.
 * Used by RequestRouter to match requests to providers.
 *
 * Capabilities are strings, not booleans. New capabilities
 * can be added without changing the interface.
 */

import type { Capability, ProviderName } from '../../shared/types/provider.types';

/** Provider capabilities entry */
interface ProviderCapabilitiesEntry {
  provider: ProviderName;
  capabilities: Capability[];
}

/**
 * Registry of provider capabilities.
 *
 * The RequestRouter uses this to find providers that can handle
 * a given set of required capabilities.
 */
export class CapabilityRegistry {
  private entries = new Map<ProviderName, Capability[]>();

  /**
   * Register a provider's capabilities.
   * Overwrites any existing registration for the same provider.
   */
  register(provider: ProviderName, capabilities: Capability[]): void {
    this.entries.set(provider, capabilities);
  }

  /**
   * Unregister a provider's capabilities.
   */
  unregister(provider: ProviderName): void {
    this.entries.delete(provider);
  }

  /**
   * Get all capabilities for a provider.
   */
  getCapabilities(provider: ProviderName): Capability[] {
    return this.entries.get(provider) ?? [];
  }

  /**
   * Check if a provider has a specific capability.
   */
  hasCapability(provider: ProviderName, capability: Capability): boolean {
    return this.entries.get(provider)?.includes(capability) ?? false;
  }

  /**
   * Check if a provider has ALL of the specified capabilities.
   */
  hasAllCapabilities(provider: ProviderName, capabilities: Capability[]): boolean {
    const providerCaps = this.entries.get(provider);
    if (!providerCaps) return false;
    return capabilities.every((cap) => providerCaps.includes(cap));
  }

  /**
   * Find all providers that have a specific capability.
   */
  getProvidersWithCapability(capability: Capability): ProviderName[] {
    const result: ProviderName[] = [];
    for (const [provider, caps] of this.entries) {
      if (caps.includes(capability)) {
        result.push(provider);
      }
    }
    return result;
  }

  /**
   * Find all providers that have ALL of the specified capabilities.
   */
  getProvidersForCapabilities(capabilities: Capability[]): ProviderName[] {
    const result: ProviderName[] = [];
    for (const [provider, caps] of this.entries) {
      if (capabilities.every((cap) => caps.includes(cap))) {
        result.push(provider);
      }
    }
    return result;
  }

  /**
   * Get all registered providers.
   */
  getRegisteredProviders(): ProviderName[] {
    return Array.from(this.entries.keys());
  }

  /**
   * Get all unique capabilities across all providers.
   */
  getAllCapabilities(): Capability[] {
    const caps = new Set<Capability>();
    for (const providerCaps of this.entries.values()) {
      for (const cap of providerCaps) {
        caps.add(cap);
      }
    }
    return Array.from(caps);
  }

  /**
   * Get a diagnostic snapshot of the registry.
   */
  getDiagnostics(): ProviderCapabilitiesEntry[] {
    return Array.from(this.entries.entries()).map(([provider, capabilities]) => ({
      provider,
      capabilities,
    }));
  }
}
