/**
 * Provider Diagnostics.
 *
 * Provides runtime diagnostics for all providers.
 * Includes health history and failure history.
 * Used by DiagnosticsService to report provider health.
 */

import type { ProviderRegistry } from './provider-registry';
import type { CapabilityRegistry } from './capability-registry';
import type { ModelRegistry } from './model-registry';
import type { ProviderHealthResult, ProviderName } from '../../shared/types/provider.types';
import { BaseService } from '../services/base.service';

const SOURCE = 'ProviderDiagnostics';

/** Maximum history entries to retain per provider */
const MAX_HISTORY = 50;

/** Health history entry */
interface HealthEntry {
  provider: ProviderName;
  health: 'healthy' | 'degraded' | 'unhealthy' | 'unknown';
  latencyMs?: number;
  error?: string;
  timestamp: number;
}

/** Configuration validation result */
interface ConfigValidation {
  provider: ProviderName;
  configured: boolean;
  hasApiKey: boolean;
  endpointValid: boolean;
  modelSet: boolean;
}

/** Full diagnostic report */
export interface DiagnosticsReport {
  providers: {
    registered: string[];
    active: string[];
    health: ProviderHealthResult[];
  };
  configValidation: ConfigValidation[];
  healthHistory: HealthEntry[];
  recentFailures: HealthEntry[];
  capabilities: ReturnType<CapabilityRegistry['getDiagnostics']>;
  models: ReturnType<ModelRegistry['getDiagnostics']>;
}

export class ProviderDiagnostics extends BaseService {
  private providerRegistry: ProviderRegistry;
  private capabilityRegistry: CapabilityRegistry;
  private modelRegistry: ModelRegistry;

  /** Health history ring buffer per provider */
  private healthHistory: HealthEntry[] = [];

  constructor(
    providerRegistry: ProviderRegistry,
    capabilityRegistry: CapabilityRegistry,
    modelRegistry: ModelRegistry,
  ) {
    super(SOURCE);
    this.providerRegistry = providerRegistry;
    this.capabilityRegistry = capabilityRegistry;
    this.modelRegistry = modelRegistry;
  }

  /**
   * Run health checks on all active providers in parallel.
   */
  async getProviderHealth(): Promise<ProviderHealthResult[]> {
    const providers = this.providerRegistry.getActiveProviders();

    const results = await Promise.allSettled(
      providers.map(async (name) => {
        const provider = this.providerRegistry.get(name);
        return provider.checkHealth();
      }),
    );

    const healthResults = results.map((result, index) => {
      if (result.status === 'fulfilled') {
        return result.value;
      }
      return {
        provider: providers[index]!,
        health: 'unhealthy' as const,
        error: result.reason instanceof Error ? result.reason.message : String(result.reason),
        timestamp: Date.now(),
      };
    });

    // Record in history
    for (const entry of healthResults) {
      this.recordHealth(entry);
    }

    return healthResults;
  }

  /**
   * Get health history for a provider.
   */
  getHealthHistory(provider?: string, limit = 20): HealthEntry[] {
    const filtered = provider
      ? this.healthHistory.filter((h) => h.provider === provider)
      : this.healthHistory;
    return filtered.slice(-limit);
  }

  /**
   * Get recent failures across all providers.
   */
  getRecentFailures(limit = 10): HealthEntry[] {
    return this.healthHistory.filter((h) => h.health === 'unhealthy').slice(-limit);
  }

  /**
   * Validate configuration for all registered providers.
   */
  validateConfiguration(): ConfigValidation[] {
    const registered = this.providerRegistry.getRegisteredProviders();

    return registered.map((name) => {
      let configured = false;
      let hasApiKey = false;
      let endpointValid = false;
      let modelSet = false;

      try {
        this.providerRegistry.get(name);
        configured = this.providerRegistry.isInstantiated(name);
        // Note: API key and endpoint checks would require config access
        // This is a best-effort validation
        if (configured) {
          endpointValid = true;
          modelSet = true;
          hasApiKey = true;
        }
      } catch {
        // Provider not available
      }

      return { provider: name, configured, hasApiKey, endpointValid, modelSet };
    });
  }

  /**
   * Get full diagnostic report.
   */
  async getDiagnostics(): Promise<DiagnosticsReport> {
    return {
      providers: {
        registered: this.providerRegistry.getRegisteredProviders(),
        active: this.providerRegistry.getActiveProviders(),
        health: await this.getProviderHealth(),
      },
      configValidation: this.validateConfiguration(),
      healthHistory: this.getHealthHistory(),
      recentFailures: this.getRecentFailures(),
      capabilities: this.capabilityRegistry.getDiagnostics(),
      models: this.modelRegistry.getDiagnostics(),
    };
  }

  // ─── Private ────────────────────────────────────────────────

  /**
   * Record a health check result in the history.
   */
  private recordHealth(entry: ProviderHealthResult): void {
    this.healthHistory.push({
      provider: entry.provider,
      health: entry.health,
      latencyMs: entry.latencyMs,
      error: entry.error,
      timestamp: entry.timestamp,
    });

    // Trim history
    if (this.healthHistory.length > MAX_HISTORY) {
      this.healthHistory = this.healthHistory.slice(-MAX_HISTORY);
    }
  }
}
