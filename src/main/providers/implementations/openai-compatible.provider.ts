/**
 * OpenAI-Compatible Provider.
 *
 * Implements the IProvider interface for OpenAI-compatible APIs.
 * Covers: OpenAI, LM Studio, Ollama, custom gateways, and any
 * provider that exposes the OpenAI chat completions API format.
 */

import type {
  ProviderName,
  Capability,
  CapabilitySet,
  ModelMetadata,
  StreamingRequest,
  ProviderChunk,
  ProviderHealthResult,
  ProviderConfig,
} from '../../../shared/types/provider.types';
import type { SecretService } from '../../services/secret.service';
import { BaseProvider } from '../base-provider';

/** Default OpenAI-compatible capabilities */
const CAPABILITIES: CapabilitySet = new Set<Capability>([
  'streaming',
  'vision',
  'json-mode',
  'structured-output',
  'tools',
  'long-context',
]);

const DEFAULT_CONTEXT_WINDOW = 128_000;
const DEFAULT_MODEL_PREFIXES: Array<{ prefix: string; contextWindow: number }> = [
  { prefix: 'gpt-4o', contextWindow: 128_000 },
  { prefix: 'gpt-4-turbo', contextWindow: 128_000 },
  { prefix: 'gpt-4', contextWindow: 8_192 },
  { prefix: 'gpt-3.5-turbo', contextWindow: 16_385 },
  { prefix: 'o1', contextWindow: 200_000 },
  { prefix: 'o3', contextWindow: 200_000 },
  { prefix: 'claude-3-opus', contextWindow: 200_000 },
  { prefix: 'claude-3-sonnet', contextWindow: 200_000 },
  { prefix: 'claude-3-haiku', contextWindow: 200_000 },
  { prefix: 'claude-3-5', contextWindow: 200_000 },
  { prefix: 'deepseek', contextWindow: 128_000 },
  { prefix: 'llama', contextWindow: 128_000 },
  { prefix: 'mistral', contextWindow: 32_000 },
  { prefix: 'mixtral', contextWindow: 32_000 },
  { prefix: 'qwen', contextWindow: 128_000 },
  { prefix: 'phi', contextWindow: 128_000 },
  { prefix: 'gemma', contextWindow: 8_192 },
];

export class OpenAICompatibleProvider extends BaseProvider {
  readonly name: ProviderName = 'openai-compatible';
  readonly displayName = 'OpenAI-Compatible';
  readonly capabilities: CapabilitySet = CAPABILITIES;
  private abortControllers = new Map<string, AbortController>();

  async initializeProvider(config: ProviderConfig, secretService: SecretService): Promise<void> {
    this.config = config;
    this.apiKey = await this.loadApiKey(secretService);
    await this.initialize();
  }

  async validateConfiguration(): Promise<{ valid: boolean; error?: string }> {
    if (this.config && !this.config.endpoint) {
      return { valid: false, error: 'Endpoint is required' };
    }
    if (this.config && !this.config.model) {
      return { valid: false, error: 'Default model is required' };
    }
    return { valid: true };
  }

  async listModels(): Promise<ModelMetadata[]> {
    try {
      const url = this.config ? `${this.config.endpoint}/models` : '';
      const apiKey = this.apiKey ?? '';

      const response = await fetch(url, {
        headers: { ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}) },
      });

      if (!response.ok) return this.getDefaultModels();

      const data = (await response.json()) as { data?: Array<{ id: string }> };
      if (!data.data || data.data.length === 0) return this.getDefaultModels();

      return data.data.map((m: { id: string }) => ({
        id: m.id,
        name: m.id,
        provider: this.name,
        contextWindow: this.inferContextWindow(m.id),
        maxOutputTokens: 4096,
        capabilities: ['streaming'],
        latencyTier: 'standard' as const,
        availability: 'available' as const,
      }));
    } catch {
      return this.getDefaultModels();
    }
  }

  async checkHealth(): Promise<ProviderHealthResult> {
    const startTime = performance.now();
    try {
      const success = await this.validateConfiguration();
      const latencyMs = Math.round(performance.now() - startTime);
      return {
        provider: this.name,
        health: success.valid ? 'healthy' : 'degraded',
        latencyMs,
        timestamp: Date.now(),
      };
    } catch {
      return {
        provider: this.name,
        health: 'unhealthy',
        timestamp: Date.now(),
      };
    }
  }

  async *streamRequest(request: StreamingRequest): AsyncGenerator<ProviderChunk> {
    const abortController = new AbortController();
    this.abortControllers.set(request.requestId, abortController);

    // Combine with caller's abort signal
    if (request.signal) {
      if (request.signal.aborted) {
        abortController.abort();
        return;
      }
      request.signal.addEventListener('abort', () => abortController.abort(), { once: true });
    }

    try {
      const body = this.buildRequestBody(request);
      const response = await this.apiPost('/chat/completions', body, {}, abortController.signal);

      if (!response.body || abortController.signal.aborted) {
        yield { type: 'error', error: 'No response body', requestId: request.requestId };
        return;
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        if (abortController.signal.aborted) break;
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed || !trimmed.startsWith('data: ')) continue;

          const data = trimmed.slice(6);
          if (data === '[DONE]') break;

          try {
            const parsed = JSON.parse(data) as {
              choices?: Array<{
                delta?: { content?: string };
                finish_reason?: string | null;
              }>;
              usage?: { prompt_tokens: number; completion_tokens: number };
            };

            const choice = parsed.choices?.[0];
            if (choice?.delta?.content) {
              yield {
                type: 'token',
                content: choice.delta.content,
                requestId: request.requestId,
              };
            }

            if (choice?.finish_reason === 'stop' || choice?.finish_reason === 'end_turn') {
              if (parsed.usage) {
                yield {
                  type: 'done',
                  usage: {
                    promptTokens: parsed.usage.prompt_tokens,
                    completionTokens: parsed.usage.completion_tokens,
                  },
                  requestId: request.requestId,
                };
              } else {
                yield { type: 'done', requestId: request.requestId };
              }
            }
          } catch {
            // Skip malformed JSON lines
          }
        }
      }
    } finally {
      this.abortControllers.delete(request.requestId);
    }
  }

  async cancelRequest(requestId: string): Promise<void> {
    const controller = this.abortControllers.get(requestId);
    if (controller) {
      controller.abort();
      this.abortControllers.delete(requestId);
    }
  }

  async dispose(): Promise<void> {
    for (const [id, controller] of this.abortControllers) {
      controller.abort();
      this.abortControllers.delete(id);
    }
  }

  // ─── Private ────────────────────────────────────────────────

  private buildRequestBody(request: StreamingRequest): Record<string, unknown> {
    const body: Record<string, unknown> = {
      model: request.model,
      messages: request.messages,
      stream: true,
    };

    if (request.temperature !== undefined) body.temperature = request.temperature;
    if (request.maxTokens !== undefined) body.max_tokens = request.maxTokens;

    return body;
  }

  private getDefaultModels(): ModelMetadata[] {
    const defaultModel = this.config?.model ?? 'gpt-4o';
    const contextWindow = this.inferContextWindow(defaultModel);

    return [
      {
        id: defaultModel,
        name: defaultModel,
        provider: this.name,
        contextWindow,
        maxOutputTokens: 4096,
        capabilities: ['streaming'],
        latencyTier: 'standard',
        availability: 'available',
      },
    ];
  }

  private inferContextWindow(modelId: string): number {
    for (const { prefix, contextWindow } of DEFAULT_MODEL_PREFIXES) {
      if (modelId.startsWith(prefix)) return contextWindow;
    }
    return DEFAULT_CONTEXT_WINDOW;
  }
}
