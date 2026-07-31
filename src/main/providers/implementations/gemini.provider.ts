/**
 * Google Gemini Provider.
 *
 * Implements the IProvider interface for Google Gemini API.
 * Uses the Gemini API format with streamGenerateContent endpoint.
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

/** Default Gemini capabilities */
const CAPABILITIES: CapabilitySet = new Set<Capability>([
  'streaming',
  'vision',
  'structured-output',
  'long-context',
  'tools',
]);

/** Known Gemini models with context windows */
const GEMINI_MODELS: Array<{ id: string; contextWindow: number }> = [
  { id: 'gemini-2.0-flash', contextWindow: 1_048_576 },
  { id: 'gemini-2.0-flash-lite', contextWindow: 1_048_576 },
  { id: 'gemini-2.5-pro', contextWindow: 2_097_152 },
  { id: 'gemini-1.5-flash', contextWindow: 1_048_576 },
  { id: 'gemini-1.5-flash-8b', contextWindow: 1_048_576 },
  { id: 'gemini-1.5-pro', contextWindow: 2_097_152 },
];

const DEFAULT_GEMINI_MODEL = 'gemini-2.0-flash';
const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta';

export class GeminiProvider extends BaseProvider {
  readonly name: ProviderName = 'gemini';
  readonly displayName = 'Google Gemini';
  readonly capabilities: CapabilitySet = CAPABILITIES;
  private abortControllers = new Map<string, AbortController>();
  private baseUrl: string;

  constructor() {
    super('GeminiProvider');
    this.baseUrl = GEMINI_API_BASE;
  }

  async initializeProvider(config: ProviderConfig, secretService: SecretService): Promise<void> {
    this.config = config;
    this.apiKey = await this.loadApiKey(secretService);

    if (config.endpoint) {
      this.baseUrl = config.endpoint.endsWith('/v1beta')
        ? config.endpoint
        : `${config.endpoint.replace(/\/+$/, '')}/v1beta`;
    }

    await this.initialize();
  }

  async validateConfiguration(): Promise<{ valid: boolean; error?: string }> {
    if (!this.apiKey) {
      return { valid: false, error: 'API key is required for Gemini' };
    }
    return { valid: true };
  }

  async listModels(): Promise<ModelMetadata[]> {
    return GEMINI_MODELS.map((model) => ({
      id: model.id,
      name: model.id,
      provider: this.name,
      contextWindow: model.contextWindow,
      maxOutputTokens: 8192,
      capabilities: ['streaming', 'vision', 'structured-output', 'long-context'],
      latencyTier: model.id.includes('flash') ? ('fast' as const) : ('standard' as const),
      availability: 'available' as const,
    }));
  }

  async checkHealth(): Promise<ProviderHealthResult> {
    const startTime = performance.now();
    try {
      if (!this.apiKey) {
        return {
          provider: this.name,
          health: 'unhealthy',
          error: 'No API key',
          timestamp: Date.now(),
        };
      }

      const url = `${this.baseUrl}/models/${this.config?.model ?? DEFAULT_GEMINI_MODEL}?key=${this.apiKey}`;
      const response = await fetch(url, { method: 'GET' });

      const latencyMs = Math.round(performance.now() - startTime);

      if (response.ok) {
        return { provider: this.name, health: 'healthy', latencyMs, timestamp: Date.now() };
      }

      return {
        provider: this.name,
        health: 'degraded',
        latencyMs,
        error: `HTTP ${response.status}`,
        timestamp: Date.now(),
      };
    } catch {
      return { provider: this.name, health: 'unhealthy', timestamp: Date.now() };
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
      const model = this.config?.model ?? DEFAULT_GEMINI_MODEL;
      const url = `${this.baseUrl}/models/${model}:streamGenerateContent?alt=sse&key=${this.apiKey}`;

      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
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
        const parts = buffer.split('\n');
        buffer = parts.pop() ?? '';

        for (const part of parts) {
          if (!part.trim() || !part.startsWith('data: ')) continue;

          const data = part.slice(6);
          if (data === '[DONE]') break;

          try {
            const parsed = JSON.parse(data) as {
              candidates?: Array<{
                content?: { parts?: Array<{ text?: string }> };
                finishReason?: string;
              }>;
              usageMetadata?: {
                promptTokenCount?: number;
                candidatesTokenCount?: number;
              };
            };

            const candidate = parsed.candidates?.[0];
            const text = candidate?.content?.parts?.[0]?.text;

            if (text) {
              yield { type: 'token', content: text, requestId: request.requestId };
            }

            if (candidate?.finishReason === 'STOP' || candidate?.finishReason === 'MAX_TOKENS') {
              const usage = parsed.usageMetadata;
              if (usage) {
                yield {
                  type: 'done',
                  usage: {
                    promptTokens: usage.promptTokenCount ?? 0,
                    completionTokens: usage.candidatesTokenCount ?? 0,
                  },
                  requestId: request.requestId,
                };
              } else {
                yield { type: 'done', requestId: request.requestId };
              }
            }
          } catch {
            // Skip malformed JSON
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

  // ─── Private ────────────────────────────────────────────────

  private buildRequestBody(request: StreamingRequest): Record<string, unknown> {
    const contents = request.messages.map((msg) => ({
      role: msg.role === 'assistant' ? 'model' : msg.role,
      parts: [{ text: msg.content }],
    }));

    const body: Record<string, unknown> = {
      contents,
      generationConfig: {
        temperature: request.temperature ?? 0.7,
        maxOutputTokens: request.maxTokens ?? 8192,
      },
    };

    return body;
  }
}
