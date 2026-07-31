/**
 * Request Router.
 *
 * Selects the appropriate provider and model based on request capabilities.
 * Routes by capability, not by provider name.
 *
 * Flow:
 * 1. Determine required capabilities from the request
 * 2. Find providers that support all required capabilities
 * 3. Select the best provider (preferred > configured > first match)
 * 4. Select the best model (preferred > highest context > lowest cost)
 * 5. Return provider + model pair
 */

import type { IProvider } from './provider.interface';
import type { ProviderName, Capability, ModelMetadata } from '../../shared/types/provider.types';
import type { CapabilityRegistry } from './capability-registry';
import type { ModelRegistry } from './model-registry';
import type { ProviderRegistry } from './provider-registry';
import type { LoggerService } from '../services/logger.service';
import { AppError, ERROR_CODES } from '../../shared/constants/errors';

const SOURCE = 'RequestRouter';

/** Input to the routing decision */
export interface RoutingRequest {
  /** Capabilities required for this request */
  requiredCapabilities: Capability[];

  /** Preferred provider (optional, from user settings) */
  preferredProvider?: ProviderName;

  /** Preferred model (optional, overrides automatic selection) */
  preferredModel?: string;
}

/** Result of a routing decision */
export interface RoutingResult {
  provider: IProvider;
  model: ModelMetadata;
}

export class RequestRouter {
  private capabilityRegistry: CapabilityRegistry;
  private modelRegistry: ModelRegistry;
  private providerRegistry: ProviderRegistry;
  private logger: LoggerService;

  constructor(
    capabilityRegistry: CapabilityRegistry,
    modelRegistry: ModelRegistry,
    providerRegistry: ProviderRegistry,
    logger: LoggerService,
  ) {
    this.capabilityRegistry = capabilityRegistry;
    this.modelRegistry = modelRegistry;
    this.providerRegistry = providerRegistry;
    this.logger = logger;
  }

  /**
   * Select a provider and model for the given request.
   *
   * Selection priority:
   * 1. Preferred model (if specified and available)
   * 2. Preferred provider
   * 3. First provider supporting all required capabilities
   * 4. Best model for the selected provider
   */
  async selectProvider(request: RoutingRequest): Promise<RoutingResult> {
    const { requiredCapabilities, preferredProvider, preferredModel } = request;

    // 1. If preferred model is specified, try to use it
    if (preferredModel) {
      const model = this.modelRegistry.getModel(preferredModel);
      if (model && model.availability === 'available') {
        try {
          const provider = this.providerRegistry.get(model.provider);
          this.logger.debug(SOURCE, `Routing to preferred model: ${preferredModel}`);
          return { provider, model };
        } catch {
          // Provider not registered — fall through
          this.logger.warn(SOURCE, `Provider for preferred model "${preferredModel}" not found`);
        }
      }
    }

    // 2. Find candidate providers
    const candidates = this.findCandidates(requiredCapabilities, preferredProvider);
    if (candidates.length === 0) {
      throw new AppError(
        ERROR_CODES.PROVIDER_NOT_CONFIGURED,
        `No provider available with capabilities: ${requiredCapabilities.join(', ')}`,
      );
    }

    // 3. Select the best provider-model pair
    const { provider, model } = this.selectBestPair(candidates, requiredCapabilities);

    this.logger.debug(
      SOURCE,
      `Routing to ${provider.name}/${model.id} (capabilities: ${requiredCapabilities.join(', ')})`,
    );

    return { provider, model };
  }

  /**
   * Find provider candidates that support all required capabilities.
   */
  private findCandidates(
    capabilities: Capability[],
    preferredProvider?: ProviderName,
  ): Array<{ name: ProviderName; provider: IProvider }> {
    // If preferred provider is specified, check it first
    if (preferredProvider) {
      if (this.capabilityRegistry.hasAllCapabilities(preferredProvider, capabilities)) {
        try {
          const provider = this.providerRegistry.get(preferredProvider);
          return [{ name: preferredProvider, provider }];
        } catch {
          // Fall through
        }
      }
    }

    // Find all providers with all required capabilities
    const providerNames = this.capabilityRegistry.getProvidersForCapabilities(capabilities);

    const candidates: Array<{ name: ProviderName; provider: IProvider }> = [];
    for (const name of providerNames) {
      try {
        const provider = this.providerRegistry.get(name);
        candidates.push({ name, provider });
      } catch {
        // Skip providers that can't be instantiated
      }
    }

    return candidates;
  }

  /**
   * Select the best provider-model pair from candidates.
   */
  private selectBestPair(
    candidates: Array<{ name: ProviderName; provider: IProvider }>,
    capabilities: Capability[],
  ): { provider: IProvider; model: ModelMetadata } {
    // First candidate's best model
    for (const { provider, name } of candidates) {
      const model = this.modelRegistry.getBestModel(capabilities);
      if (model && model.provider === name) {
        return { provider, model };
      }

      // Fallback: get any model from this provider with required capabilities
      const providerModels = this.modelRegistry
        .getModelsByProvider(name)
        .filter((m) => capabilities.every((cap) => m.capabilities.includes(cap)))
        .filter((m) => m.availability === 'available');

      if (providerModels.length > 0) {
        return { provider, model: providerModels[0]! };
      }
    }

    // Last resort: return the first candidate without model filtering
    const first = candidates[0]!;
    const anyModel = this.modelRegistry.getModelsByProvider(first.name);

    if (anyModel.length === 0) {
      throw new AppError(
        ERROR_CODES.PROVIDER_MODEL_NOT_FOUND,
        `No available models for provider "${first.name}"`,
      );
    }

    return { provider: first.provider, model: anyModel[0]! };
  }
}
