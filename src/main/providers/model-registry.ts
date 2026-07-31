/**
 * Model Registry.
 *
 * Stores metadata for all known models across all providers.
 * The RequestRouter uses this to select the best model
 * for a given request based on capabilities, context window, etc.
 */

import type { ModelMetadata, ProviderName, Capability } from '../../shared/types/provider.types';

/**
 * Registry of model metadata.
 *
 * Models are registered when providers are initialized.
 * The rest of the application queries this registry
 * instead of hardcoding model names.
 */
export class ModelRegistry {
  private models = new Map<string, ModelMetadata>();

  /**
   * Register a model. Overwrites if ID already exists.
   */
  register(model: ModelMetadata): void {
    this.models.set(model.id, model);
  }

  /**
   * Register multiple models at once.
   */
  registerMany(models: ModelMetadata[]): void {
    for (const model of models) {
      this.models.set(model.id, model);
    }
  }

  /**
   * Unregister a model by ID.
   */
  unregister(modelId: string): void {
    this.models.delete(modelId);
  }

  /**
   * Unregister all models for a provider.
   */
  unregisterByProvider(provider: ProviderName): void {
    for (const [id, model] of this.models) {
      if (model.provider === provider) {
        this.models.delete(id);
      }
    }
  }

  /**
   * Get a model by ID.
   */
  getModel(id: string): ModelMetadata | undefined {
    return this.models.get(id);
  }

  /**
   * Get all models for a provider.
   */
  getModelsByProvider(provider: ProviderName): ModelMetadata[] {
    return Array.from(this.models.values()).filter((m) => m.provider === provider);
  }

  /**
   * Get all models that have a specific capability.
   */
  getModelsByCapability(capability: Capability): ModelMetadata[] {
    return Array.from(this.models.values()).filter((m) => m.capabilities.includes(capability));
  }

  /**
   * Get all models that have ALL of the specified capabilities.
   */
  getModelsForCapabilities(capabilities: Capability[]): ModelMetadata[] {
    return Array.from(this.models.values()).filter((m) =>
      capabilities.every((cap) => m.capabilities.includes(cap)),
    );
  }

  /**
   * Get all available models.
   */
  getAvailableModels(): ModelMetadata[] {
    return Array.from(this.models.values()).filter((m) => m.availability === 'available');
  }

  /**
   * Search models by name (case-insensitive partial match).
   */
  search(query: string): ModelMetadata[] {
    const lower = query.toLowerCase();
    return Array.from(this.models.values()).filter(
      (m) => m.id.toLowerCase().includes(lower) || m.name.toLowerCase().includes(lower),
    );
  }

  /**
   * Get the best model for a set of capabilities.
   * Prefers available models, then fast latency, then lower cost.
   */
  getBestModel(capabilities: Capability[]): ModelMetadata | undefined {
    const candidates = this.getModelsForCapabilities(capabilities).filter(
      (m) => m.availability === 'available',
    );

    if (candidates.length === 0) return undefined;

    // Sort by latency tier, then by cost
    const latencyOrder = { fast: 0, standard: 1, slow: 2 };
    candidates.sort((a, b) => {
      const aLatency = latencyOrder[a.latencyTier] ?? 1;
      const bLatency = latencyOrder[b.latencyTier] ?? 1;
      if (aLatency !== bLatency) return aLatency - bLatency;

      // Lower cost first
      const aCost = (a.costPerInputToken ?? 0) + (a.costPerOutputToken ?? 0);
      const bCost = (b.costPerInputToken ?? 0) + (b.costPerOutputToken ?? 0);
      return aCost - bCost;
    });

    return candidates[0];
  }

  /**
   * Get all registered models.
   */
  getAll(): ModelMetadata[] {
    return Array.from(this.models.values());
  }

  /**
   * Get total count of registered models.
   */
  get size(): number {
    return this.models.size;
  }

  /**
   * Get a diagnostic snapshot of the registry.
   */
  getDiagnostics(): {
    totalModels: number;
    byProvider: Record<string, number>;
    byAvailability: Record<string, number>;
  } {
    const byProvider: Record<string, number> = {};
    const byAvailability: Record<string, number> = {};

    for (const model of this.models.values()) {
      byProvider[model.provider] = (byProvider[model.provider] ?? 0) + 1;
      byAvailability[model.availability] = (byAvailability[model.availability] ?? 0) + 1;
    }

    return {
      totalModels: this.models.size,
      byProvider,
      byAvailability,
    };
  }
}
