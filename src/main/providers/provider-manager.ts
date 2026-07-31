/**
 * Provider Manager.
 *
 * Core orchestrator for the provider layer.
 * Manages provider lifecycle, configuration, health, and request handling.
 *
 * The ProviderManager is the only service that business logic communicates with.
 * It delegates to:
 * - ProviderRegistry for provider instantiation
 * - CapabilityRegistry for capability queries
 * - ModelRegistry for model metadata
 * - RequestRouter for routing decisions
 * - RetryStrategy for retry logic
 * - ErrorTranslator for error translation
 * - EventBus for event publishing
 */

import type { IProvider } from './provider.interface';
import type { ProviderRegistry } from './provider-registry';
import type { RequestRouter, RoutingRequest } from './request-router';
import type {
  ProviderName,
  ModelMetadata,
  StreamingRequest,
  ProviderChunk,
  ProviderHealthResult,
  Capability,
  ProviderConfig,
  RetryConfig,
} from '../../shared/types/provider.types';
import type { LoggerService } from '../services/logger.service';
import type { ConfigService } from '../services/config.service';
import type { SecretService } from '../services/secret.service';
import type { EventBus } from '../events/event-bus';
import { BaseService } from '../services/base.service';
import { RetryStrategy } from './retry-strategy';
import { translateProviderError, isRetryableError } from './error-translator';
import { ERROR_CODES, AppError } from '../../shared/constants/errors';
import { DEFAULT_PROVIDER_TIMEOUT_MS } from '../../shared/constants/defaults';
import { ProviderDiagnostics } from './provider-diagnostics';
import { ProviderMetricsService } from './provider-metrics';

const SOURCE = 'ProviderManager';

export class ProviderManager extends BaseService {
  private configService: ConfigService;
  private secretService: SecretService;
  private eventBus: EventBus;
  private logger: LoggerService;
  private providerRegistry: ProviderRegistry;
  private requestRouter: RequestRouter;
  private retryStrategy: RetryStrategy;
  private diagnostics: ProviderDiagnostics;
  private metrics: ProviderMetricsService;

  constructor(
    configService: ConfigService,
    secretService: SecretService,
    eventBus: EventBus,
    logger: LoggerService,
    providerRegistry: ProviderRegistry,
    _capabilityRegistry: unknown,
    _modelRegistry: unknown,
    requestRouter: RequestRouter,
    diagnostics: ProviderDiagnostics,
    metrics?: ProviderMetricsService,
    retryStrategy?: RetryStrategy,
  ) {
    super(SOURCE);
    this.configService = configService;
    this.secretService = secretService;
    this.eventBus = eventBus;
    this.logger = logger;
    this.providerRegistry = providerRegistry;
    this.requestRouter = requestRouter;
    this.retryStrategy = retryStrategy ?? new RetryStrategy();
    this.diagnostics = diagnostics;
    this.metrics = metrics ?? new ProviderMetricsService();
  }

  // ─── Lifecycle ─────────────────────────────────────────────────

  async initialize(): Promise<void> {
    await super.initialize();
    await this.initializeProviders();
  }

  async start(): Promise<void> {
    await super.start();
  }

  async stop(): Promise<void> {
    await this.disconnectProviders();
    await super.stop();
  }

  async dispose(): Promise<void> {
    await this.providerRegistry.disposeAll();
    await super.dispose();
  }

  // ─── Public API ────────────────────────────────────────────────

  /**
   * Get a provider by name. Creates it if not yet instantiated.
   */
  async getProvider(name: ProviderName): Promise<IProvider> {
    try {
      return this.providerRegistry.get(name);
    } catch (error) {
      throw translateProviderError(error, name);
    }
  }

  /**
   * Get the configured active provider (first enabled provider).
   */
  async getActiveProvider(): Promise<IProvider | null> {
    const config = this.configService.getConfig();
    const enabledProvider = config.providers.find((p) => p.enabled);

    if (!enabledProvider) {
      return null;
    }

    try {
      return this.providerRegistry.get(enabledProvider.name);
    } catch {
      return null;
    }
  }

  /**
   * Test a provider connection.
   * Validates configuration and makes a lightweight API call.
   */
  async testConnection(name: ProviderName): Promise<{ success: boolean; error?: string }> {
    const config = this.getProviderConfig(name);
    if (!config) {
      return { success: false, error: 'Provider not configured' };
    }

    try {
      const provider = this.providerRegistry.get(name);
      await provider.initializeProvider(config, this.secretService);
      const result = await provider.validateConfiguration();
      this.logger.info(
        SOURCE,
        `Provider "${name}" connection test: ${result.valid ? 'OK' : 'FAILED'}`,
      );
      return { success: result.valid, error: result.error };
    } catch (error) {
      const appError = translateProviderError(error, name);
      this.logger.warn(SOURCE, `Provider "${name}" connection test failed`, appError);
      return { success: false, error: appError.userMessage || appError.message };
    }
  }

  /**
   * List available models from a provider.
   */
  async listModels(name: ProviderName): Promise<ModelMetadata[]> {
    const config = this.getProviderConfig(name);
    if (!config) {
      return [];
    }

    try {
      const provider = this.providerRegistry.get(name);
      await provider.initializeProvider(config, this.secretService);
      const models = await provider.listModels();
      return models;
    } catch (error) {
      this.logger.error(SOURCE, `Failed to list models for "${name}"`, error);
      return [];
    }
  }

  /**
   * Route and stream a request.
   * 1. Route to the best provider/model
   * 2. Stream the response
   * 3. Handle errors, retries, and events
   */
  async *streamRequest(
    request: StreamingRequest,
    routingOverrides?: {
      requiredCapabilities?: Capability[];
      preferredProvider?: ProviderName;
      preferredModel?: string;
      retryConfig?: Partial<RetryConfig>;
      timeoutMs?: number;
    },
  ): AsyncGenerator<ProviderChunk> {
    // Input validation
    if (!request.requestId) {
      yield { type: 'error', error: 'Request ID is required', requestId: '' };
      return;
    }
    if (!request.messages || request.messages.length === 0) {
      yield {
        type: 'error',
        error: 'Messages array must not be empty',
        requestId: request.requestId,
      };
      return;
    }

    const { routingResult, providerName } = await this.resolveRouting(request, routingOverrides);

    // Emit started event + record metrics
    this.emitRequestEvent('provider:request-started', {
      requestId: request.requestId,
      provider: providerName,
      model: routingResult.model.id,
    });
    this.metrics.recordRequestStarted(providerName, request.requestId);

    // Create abort controller for timeout
    const timeoutMs = routingOverrides?.timeoutMs ?? DEFAULT_PROVIDER_TIMEOUT_MS;
    const abortController = new AbortController();
    const timeoutId = setTimeout(() => abortController.abort(), timeoutMs);

    // Combine signals
    const combinedSignal = request.signal
      ? combineAbortSignals(request.signal, abortController.signal)
      : abortController.signal;

    const streamRequest: StreamingRequest = {
      ...request,
      model: routingResult.model.id,
      signal: combinedSignal,
    };

    // Stream with retry — only retry BEFORE first token is yielded
    // Once streaming starts (tokens yielded), retrying would produce duplicates
    let lastError: Error | undefined;
    let firstTokenYielded = false;

    const maxAttempts = routingOverrides?.retryConfig?.maxAttempts ?? 3;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      // Don't retry after tokens have already been yielded
      if (firstTokenYielded) break;

      // Don't retry non-retryable errors
      if (lastError && !isRetryableError(lastError)) break;

      // Wait before retry (not on first attempt)
      if (attempt > 1) {
        this.metrics.recordRetry(providerName);
        const delay = this.retryStrategy.calculateDelay(attempt, routingOverrides?.retryConfig);
        await new Promise((resolve) => setTimeout(resolve, delay));
      }

      lastError = undefined;

      try {
        const stream = routingResult.provider.streamRequest(streamRequest);
        for await (const chunk of stream) {
          if (!firstTokenYielded) firstTokenYielded = true;
          yield chunk;
        }
        // Stream completed successfully
        clearTimeout(timeoutId);
        this.metrics.recordRequestSuccess(providerName, request.requestId, performance.now());
        this.emitRequestEvent('provider:request-completed', {
          requestId: request.requestId,
          provider: providerName,
        });
        this.health = 'healthy';
        return;
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));

        // If tokens were already yielded, we can't retry — report the error immediately
        if (firstTokenYielded) {
          clearTimeout(timeoutId);
          const appError = translateProviderError(lastError, providerName, request.requestId);
          if (appError.code !== ERROR_CODES.PROVIDER_CANCEL_FAILED) {
            this.health = 'degraded';
          }
          yield {
            type: 'error',
            error: appError.userMessage,
            requestId: request.requestId,
          };
          return;
        }
      }
    }

    // All retries exhausted without yielding any tokens
    clearTimeout(timeoutId);
    this.metrics.recordRequestFailure(providerName);

    if (lastError) {
      const appError = translateProviderError(lastError, providerName, request.requestId);
      if (appError.code !== ERROR_CODES.PROVIDER_CANCEL_FAILED) {
        this.health = 'degraded';
      }
      yield {
        type: 'error',
        error: appError.userMessage,
        requestId: request.requestId,
      };
    }
  }

  /**
   * Cancel an in-flight request.
   */
  async cancelRequest(requestId: string, providerName?: ProviderName): Promise<void> {
    if (providerName) {
      try {
        const provider = this.providerRegistry.get(providerName);
        await provider.cancelRequest(requestId);
      } catch (error) {
        throw translateProviderError(error, providerName);
      }
    }
  }

  /**
   * Get provider health for all registered providers.
   */
  async checkAllProviderHealth(): Promise<ProviderHealthResult[]> {
    return this.diagnostics.getProviderHealth();
  }

  /**
   * Get the diagnostics service.
   */
  getDiagnostics(): ProviderDiagnostics {
    return this.diagnostics;
  }

  /**
   * Get the metrics service.
   */
  getMetrics(): ProviderMetricsService {
    return this.metrics;
  }

  // ─── Private ──────────────────────────────────────────────────

  /**
   * Initialize configured providers.
   */
  private async initializeProviders(): Promise<void> {
    const config = this.configService.getConfig();

    for (const providerConfig of config.providers) {
      if (!providerConfig.enabled) continue;

      try {
        const provider = this.providerRegistry.get(providerConfig.name);
        await provider.initializeProvider(providerConfig, this.secretService);
        this.logger.info(SOURCE, `Provider initialized: ${providerConfig.name}`);
      } catch (error) {
        this.logger.error(SOURCE, `Failed to initialize provider "${providerConfig.name}"`, error);
      }
    }
  }

  /**
   * Disconnect all providers.
   */
  private async disconnectProviders(): Promise<void> {
    for (const name of this.providerRegistry.getActiveProviders()) {
      try {
        const provider = this.providerRegistry.get(name);
        await provider.dispose();
      } catch {
        // Best-effort cleanup
      }
    }
  }

  /**
   * Resolve routing for a request.
   */
  private async resolveRouting(
    _request: StreamingRequest,
    overrides?: {
      requiredCapabilities?: Capability[];
      preferredProvider?: ProviderName;
      preferredModel?: string;
    },
  ): Promise<{
    routingResult: import('./request-router').RoutingResult;
    providerName: ProviderName;
  }> {
    const routingRequest: RoutingRequest = {
      requiredCapabilities: overrides?.requiredCapabilities ?? ['streaming'],
      preferredProvider: overrides?.preferredProvider,
      preferredModel: overrides?.preferredModel,
    };

    try {
      const routingResult = await this.requestRouter.selectProvider(routingRequest);
      return { routingResult, providerName: routingResult.provider.name };
    } catch (error) {
      this.logger.error(SOURCE, 'Routing failed', error);
      throw new AppError(
        ERROR_CODES.PROVIDER_NOT_CONFIGURED,
        'No provider available. Configure a provider in Settings.',
      );
    }
  }

  /**
   * Emit an event through the event bus.
   */
  private emitRequestEvent(
    event: 'provider:request-started' | 'provider:request-completed',
    payload: { requestId: string; provider: ProviderName; model?: string; usage?: unknown },
  ): void {
    try {
      this.eventBus.emit(event, payload as never);
    } catch {
      // Events are best-effort
    }
  }

  /**
   * Get a provider's configuration from the global config.
   */
  private getProviderConfig(name: ProviderName): ProviderConfig | undefined {
    const config = this.configService.getConfig();
    const providerConfig = config.providers.find((p) => p.name === name);

    if (!providerConfig) return undefined;

    return {
      name: providerConfig.name,
      endpoint: providerConfig.endpoint,
      model: providerConfig.model,
      visionModel: providerConfig.visionModel,
      apiKeyRef: providerConfig.apiKeyRef,
      enabled: providerConfig.enabled,
    };
  }
}

// ─── Utility ─────────────────────────────────────────────────────

/**
 * Combine two AbortSignals into one.
 */
function combineAbortSignals(...signals: AbortSignal[]): AbortSignal {
  const controller = new AbortController();

  const onAbort = () => {
    controller.abort();
    for (const signal of signals) {
      signal.removeEventListener('abort', onAbort);
    }
  };

  for (const signal of signals) {
    if (signal.aborted) {
      controller.abort();
      return controller.signal;
    }
    signal.addEventListener('abort', onAbort);
  }

  return controller.signal;
}
