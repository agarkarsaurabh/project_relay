/**
 * Base Provider.
 *
 * Abstract base class for all AI provider implementations.
 * Provides shared HTTP logic, error handling, and lifecycle.
 * Concrete providers extend this and implement the provider-specific API calls.
 */

import type {
  ProviderName,
  CapabilitySet,
  ModelMetadata,
  StreamingRequest,
  ProviderChunk,
  ProviderHealthResult,
  ProviderConfig,
} from '../../shared/types/provider.types';
import type { SecretService } from '../services/secret.service';
import type { IProvider } from './provider.interface';
import { BaseService } from '../services/base.service';

export abstract class BaseProvider extends BaseService implements IProvider {
  public abstract readonly name: ProviderName;
  public abstract readonly displayName: string;
  public abstract readonly capabilities: CapabilitySet;

  protected config: ProviderConfig | null = null;
  protected apiKey: string | null = null;

  constructor(sourceName = 'Provider') {
    super(sourceName);
  }

  abstract initializeProvider(config: ProviderConfig, secretService: SecretService): Promise<void>;

  abstract validateConfiguration(): Promise<{ valid: boolean; error?: string }>;
  abstract listModels(): Promise<ModelMetadata[]>;
  abstract checkHealth(): Promise<ProviderHealthResult>;
  abstract streamRequest(request: StreamingRequest): AsyncGenerator<ProviderChunk>;
  abstract cancelRequest(requestId: string): Promise<void>;

  /**
   * Fetch API key from SecretService and store in memory.
   */
  protected async loadApiKey(secretService: SecretService): Promise<string | null> {
    if (!this.config) return null;
    return secretService.getSecret(this.config.apiKeyRef);
  }

  /**
   * Make an HTTP POST request to the provider API.
   */
  protected async apiPost(
    endpoint: string,
    body: Record<string, unknown>,
    headers: Record<string, string> = {},
    signal?: AbortSignal,
  ): Promise<Response> {
    const url = this.config ? `${this.config.endpoint}${endpoint}` : endpoint;
    const apiKey = this.apiKey ?? '';

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
        ...headers,
      },
      body: JSON.stringify(body),
      signal,
    });

    if (!response.ok) {
      const errorBody = await response.text().catch(() => '');
      const error = new Error(`HTTP ${response.status}: ${errorBody || response.statusText}`);
      (error as unknown as { status: number }).status = response.status;
      throw error;
    }

    return response;
  }
}
