/**
 * Provider type definitions.
 *
 * Defines the contracts for the Provider Layer:
 * - Provider capabilities (dynamic registry, not hardcoded booleans)
 * - Model metadata (context windows, cost, availability)
 * - Streaming request/response types
 * - Provider health and configuration
 */

// ─── Capabilities ────────────────────────────────────────────────

/**
 * Individual capability a provider or model can support.
 * The CapabilityRegistry uses these to match requests to providers.
 */
export type Capability =
  | 'streaming'
  | 'vision'
  | 'tools'
  | 'audio-input'
  | 'audio-output'
  | 'structured-output'
  | 'json-mode'
  | 'embeddings'
  | 'image-generation'
  | 'long-context'
  | 'reasoning'
  | 'realtime'
  | 'file-upload';

/** A set of capabilities */
export type CapabilitySet = Set<Capability>;

// ─── Model Metadata ──────────────────────────────────────────────

/** Full model metadata for the Model Registry */
export interface ModelMetadata {
  /** Unique model identifier (e.g., "gpt-4o", "gemini-2.0-flash") */
  id: string;

  /** Human-readable display name */
  name: string;

  /** Provider this model belongs to */
  provider: ProviderName;

  /** Maximum context window in tokens */
  contextWindow: number;

  /** Maximum output tokens */
  maxOutputTokens: number;

  /** Capabilities this model supports */
  capabilities: Capability[];

  /** Cost per input token in USD (optional) */
  costPerInputToken?: number;

  /** Cost per output token in USD (optional) */
  costPerOutputToken?: number;

  /** Latency tier */
  latencyTier: 'fast' | 'standard' | 'slow';

  /** Current availability */
  availability: 'available' | 'limited' | 'unavailable';
}

// ─── Streaming Types ─────────────────────────────────────────────

/** A chunk from a streaming provider response */
export interface ProviderChunk {
  type: 'token' | 'done' | 'error';
  content?: string;
  usage?: TokenUsage;
  error?: string;
  requestId: string;
}

/** Token usage from provider response */
export interface TokenUsage {
  promptTokens: number;
  completionTokens: number;
}

/** Streaming request to a provider */
export interface StreamingRequest {
  /** Unique request identifier for cancellation */
  requestId: string;

  /** Model to use */
  model: string;

  /** Messages in provider format */
  messages: ProviderMessage[];

  /** Sampling temperature (0-2) */
  temperature?: number;

  /** Maximum tokens to generate */
  maxTokens?: number;

  /** Image attachments for vision requests */
  images?: ImageAttachment[];

  /** Abort signal for request cancellation */
  signal?: AbortSignal;
}

// ─── Provider Message Format ─────────────────────────────────────

/** A message in provider format */
export interface ProviderMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

/** Image attachment for vision requests */
export interface ImageAttachment {
  /** Base64-encoded image data */
  data: string;
  mimeType: 'image/png' | 'image/jpeg';
}

// ─── Provider Configuration ──────────────────────────────────────

/** Provider configuration (from config.json) */
export interface ProviderConfig {
  name: ProviderName;
  endpoint: string;
  model: string;
  visionModel?: string;
  apiKeyRef: string;
  enabled: boolean;
}

// ─── Provider Health ─────────────────────────────────────────────

/** Provider health status */
export type ProviderHealth = 'healthy' | 'degraded' | 'unhealthy' | 'unknown';

/** Provider health check result */
export interface ProviderHealthResult {
  provider: ProviderName;
  health: ProviderHealth;
  latencyMs?: number;
  error?: string;
  timestamp: number;
}

// ─── Provider Name ───────────────────────────────────────────────

/** Provider name identifiers */
export type ProviderName = 'openai-compatible' | 'gemini' | 'omniroute';

// ─── Retry Configuration ─────────────────────────────────────────

/** Retry strategy configuration */
export interface RetryConfig {
  /** Maximum number of retry attempts */
  maxAttempts: number;

  /** Base delay in milliseconds */
  baseDelayMs: number;

  /** Maximum delay in milliseconds */
  maxDelayMs: number;

  /** Backoff multiplier */
  multiplier: number;

  /** Jitter range (0-1). 0 = no jitter, 1 = full jitter */
  jitter: number;
}

// ─── Provider Result ─────────────────────────────────────────────

/** Result from a non-streaming provider request */
export interface ProviderResult {
  content: string;
  usage: TokenUsage;
  requestId: string;
  model: string;
}

// ─── Legacy Types (kept for backward compatibility) ──────────────

/** Legacy model info — prefer ModelMetadata */
export interface ModelInfo {
  id: string;
  name: string;
  contextLength?: number;
  vision?: boolean;
}

/** Legacy provider capabilities — prefer CapabilitySet */
export interface ProviderCapabilities {
  streaming: boolean;
  vision: boolean;
  tools: boolean;
  audio: boolean;
  reasoning: boolean;
  jsonOutput: boolean;
}

/** Legacy provider request — prefer StreamingRequest */
export interface ProviderRequest {
  model: string;
  messages: ProviderMessage[];
  stream: boolean;
  temperature?: number;
  maxTokens?: number;
  images?: ImageAttachment[];
}
