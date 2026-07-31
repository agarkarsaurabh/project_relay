/**
 * OmniRoute Provider.
 *
 * Implements the IProvider interface for the OmniRoute gateway.
 * OmniRoute is treated as a generic provider — Project Relay does not
 * need to know whether OmniRoute routes to Gemini, OpenAI, or other backends.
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

/** Default OmniRoute capabilities */
const CAPABILITIES: CapabilitySet = new Set<Capability>([
  'streaming',
  'vision',
  'json-mode',
  'structured-output',
  'tools',
  'long-context',
]);

const OMNICAPABLE_MODELS = ['auto', 'omni-1', 'omni-1-mini', 'router-v1'];

export class OmniRouteProvider extends BaseProvider {
  readonly name: ProviderName = 'omniroute';
  readonly displayName = 'OmniRoute';
  readonly capabilities: CapabilitySet = CAPABILITIES;
  private abortControllers = new Map<string, AbortController>();

  async initializeProvider(config: ProviderConfig, secretService: SecretService): Promise<void> {
    this.config = config;
    this.apiKey = await this.loadApiKey(secretService);
    await this.initialize();
  }

  async validateConfiguration(): Promise<{ valid: boolean; error?: string }> {
    if (!this.config || !this.config.endpoint) {
      return { valid: false, error: 'OmniRoute endpoint is required' };
    }
    return { valid: true };
  }

  async listModels(): Promise<ModelMetadata[]> {
    return OMNICAPABLE_MODELS.map((id) => ({
      id,
      name: id,
      provider: this.name,
      contextWindow: 128_000,
      maxOutputTokens: 4096,
      capabilities: ['streaming', 'vision', 'tools', 'structured-output'],
      latencyTier: 'standard' as const,
      availability: 'available' as const,
    }));
  }

  async checkHealth(): Promise<ProviderHealthResult> {
    const startTime = performance.now();
    try {
      const result = await this.validateConfiguration();
      const latencyMs = Math.round(performance.now() - startTime);
      return {
        provider: this.name,
        health: result.valid ? 'healthy' : 'degraded',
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
      const body = {
        model: request.model,
        messages: request.messages,
        stream: true,
        temperature: request.temperature ?? 0.7,
        max_tokens: request.maxTokens ?? 4096,
      };

      const response = await fetch(`${this.config?.endpoint}/v1/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(this.apiKey ? { Authorization: `Bearer ${this.apiKey}` } : {}),
        },
        body: JSON.stringify(body),
        signal: abortController.signal,
      });

      if (!response.ok) {
        const errorText = await response.text().catch(() => '');
        const error = new Error(`HTTP ${response.status}: ${errorText}`);
        (error as unknown as { status: number }).status = response.status;
        throw error;
      }

      if (!response.body) {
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

            if (choice?.finish_reason === 'stop') {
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
    this.abortControllers.get(requestId)?.abort();
    this.abortControllers.delete(requestId);
  }

  async dispose(): Promise<void> {
    for (const [id, controller] of this.abortControllers) {
      controller.abort();
      this.abortControllers.delete(id);
    }
  }
}
