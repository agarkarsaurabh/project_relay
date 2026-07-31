/**
 * Provider Interface.
 *
 * Every AI provider must implement this interface.
 * The interface extends BaseService for lifecycle management.
 *
 * Providers are responsible for:
 * - Connecting to the AI service
 * - Validating configuration
 * - Listing available models
 * - Streaming responses
 * - Health checking
 *
 * Providers throw provider-specific errors. The ProviderManager
 * translates these to AppError before they reach business logic.
 */

import type { BaseService } from '../services/base.service';
import type {
  ProviderName,
  ProviderConfig,
  CapabilitySet,
  ModelMetadata,
  StreamingRequest,
  ProviderChunk,
  ProviderHealthResult,
} from '../../shared/types/provider.types';
import type { SecretService } from '../services/secret.service';

/**
 * Provider interface.
 *
 * All providers must implement this interface.
 * Extends BaseService for lifecycle management.
 */
export interface IProvider extends BaseService {
  /** Unique provider identifier */
  readonly name: ProviderName;

  /** Human-readable display name */
  readonly displayName: string;

  /** Capabilities this provider supports */
  readonly capabilities: CapabilitySet;

  /**
   * Initialize the provider with configuration.
   * Called once during startup. Should establish connections,
   * validate API keys, etc.
   */
  initializeProvider(config: ProviderConfig, secretService: SecretService): Promise<void>;

  /**
   * Validate the provider's configuration.
   * Returns whether the configuration is valid and any error message.
   */
  validateConfiguration(): Promise<{ valid: boolean; error?: string }>;

  /**
   * List available models from this provider.
   */
  listModels(): Promise<ModelMetadata[]>;

  /**
   * Check provider health.
   * Makes a lightweight request to verify connectivity.
   */
  checkHealth(): Promise<ProviderHealthResult>;

  /**
   * Stream a request to the provider.
   * Returns an async generator of ProviderChunk.
   */
  streamRequest(request: StreamingRequest): AsyncGenerator<ProviderChunk>;

  /**
   * Cancel an in-flight request.
   */
  cancelRequest(requestId: string): Promise<void>;

  /**
   * Dispose of provider resources.
   * Called during shutdown.
   */
  dispose(): Promise<void>;
}
