/**
 * Prompt Engine Types.
 *
 * All types used by the Prompt Engine pipeline.
 * Provider-independent — no provider-specific formatting here.
 */

import type { Capability } from './provider.types';

// ─── Prompt Layers ─────────────────────────────────────────────

/** Prompt layer in the hierarchy (ordered by precedence) */
export type PromptLayer = 'system' | 'role' | 'domain' | 'specialization';

/** Ordering for prompt layers (lower = higher priority) */
export const LAYER_ORDER: Record<PromptLayer, number> = {
  system: 0,
  role: 1,
  domain: 2,
  specialization: 3,
};

// ─── Prompt Metadata ───────────────────────────────────────────

/** Metadata for a prompt template */
export interface PromptMetadata {
  /** Unique identifier */
  id: string;

  /** Semantic version */
  version: string;

  /** Layer in the hierarchy */
  layer: PromptLayer;

  /** Human-readable description */
  description: string;

  /** Required variable names */
  requiredVariables: string[];

  /** Optional variable names with defaults */
  optionalVariables: Record<string, string>;

  /** Tags for filtering */
  tags: string[];

  /** Minimum capabilities required to use this prompt */
  minimumCapabilities: Capability[];

  /** Compatible model IDs (empty = all models) */
  compatibleModels: string[];

  /** Last updated timestamp (ISO 8601) */
  lastUpdated: string;
}

// ─── Prompt Template ───────────────────────────────────────────

/** A loaded prompt template with metadata and content */
export interface PromptTemplate {
  /** Template metadata */
  metadata: PromptMetadata;

  /** Raw Markdown content (may contain variable placeholders) */
  content: string;

  /** Absolute file path */
  filePath: string;

  /** SHA-256 hash of content (for cache invalidation) */
  hash: string;
}

// ─── Variables ─────────────────────────────────────────────────

/** Variables for prompt template substitution */
export interface PromptVariables {
  [key: string]: string | string[] | number | boolean | undefined;
}

/** Variable definition with metadata */
export interface VariableDefinition {
  /** Variable name */
  name: string;

  /** Whether this variable is required */
  required: boolean;

  /** Default value (if optional) */
  defaultValue?: string;

  /** Description for documentation */
  description?: string;
}

// ─── Context ───────────────────────────────────────────────────

/** Context for prompt composition */
export interface PromptContext {
  /** User's input text (transcript, question, etc.) */
  userInput: string;

  /** Conversation history */
  conversationHistory: ConversationMessage[];

  /** Application metadata */
  metadata: ContextMetadata;

  /** Active provider name */
  providerName?: string;

  /** Active model ID */
  modelId?: string;

  /** Model context window (tokens) */
  contextWindow?: number;

  /** Available capabilities */
  capabilities?: Capability[];

  /** Screenshot data (optional) */
  screenshot?: {
    data: string;
    mimeType: 'image/png' | 'image/jpeg';
  };

  /** Additional dynamic context */
  extras?: Record<string, unknown>;
}

/** A single conversation message */
export interface ConversationMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp?: number;
}

/** Application metadata for context */
export interface ContextMetadata {
  /** Application version */
  appVersion: string;

  /** Operating system */
  platform: string;

  /** Current language */
  language: string;

  /** Active role */
  role?: string;

  /** Active domain */
  domain?: string;

  /** Active specializations */
  specializations?: string[];
}

// ─── Composed Prompt ───────────────────────────────────────────

/** A fully composed prompt ready for the Provider Layer */
export interface ComposedPrompt {
  /** System prompt (composed from layers) */
  system: string;

  /** User message */
  user: string;

  /** Conversation messages (for context) */
  messages: ConversationMessage[];

  /** Vision images */
  images?: Array<{
    data: string;
    mimeType: 'image/png' | 'image/jpeg';
  }>;

  /** Token estimates */
  tokenEstimate: TokenEstimate;

  /** Composition metadata */
  composition: CompositionMetadata;
}

/** Token estimate for a composed prompt */
export interface TokenEstimate {
  /** Estimated system prompt tokens */
  systemTokens: number;

  /** Estimated user message tokens */
  userTokens: number;

  /** Estimated conversation history tokens */
  conversationTokens: number;

  /** Total estimated tokens */
  totalTokens: number;

  /** Reserved output tokens */
  outputTokens: number;

  /** Remaining context window tokens */
  remainingTokens: number;
}

/** Metadata about how the prompt was composed */
export interface CompositionMetadata {
  /** Prompt versions used */
  versions: Record<PromptLayer, string>;

  /** Variables resolved */
  variablesUsed: string[];

  /** Variables missing (required but not provided) */
  variablesMissing: string[];

  /** Layers included */
  layersIncluded: PromptLayer[];

  /** Whether token budget was exceeded */
  budgetExceeded: boolean;

  /** Cache hit status */
  cacheHit: boolean;

  /** Composition time in ms */
  compositionTimeMs: number;

  /** Optimizations applied */
  optimizationsApplied: string[];
}

// ─── Prompt Request/Response ───────────────────────────────────

/** Request to compose a prompt */
export interface PromptRequest {
  /** Context for composition */
  context: PromptContext;

  /** Prompt overrides (optional) */
  overrides?: {
    /** Override role */
    role?: string;

    /** Override domain */
    domain?: string;

    /** Override specializations */
    specializations?: string[];

    /** Override system prompt content */
    systemPrompt?: string;

    /** Override token budget */
    maxTokens?: number;
  };
}

/** Result of prompt composition */
export interface PromptResult {
  /** The composed prompt */
  prompt: ComposedPrompt;

  /** Whether the composition was successful */
  success: boolean;

  /** Error if composition failed */
  error?: string;

  /** Diagnostics */
  diagnostics: CompositionMetadata;
}

// ─── Cache ─────────────────────────────────────────────────────

/** Cache key for a composed prompt */
export interface PromptCacheKey {
  /** Hash of the prompt versions used */
  versionsHash: string;

  /** Hash of the variables */
  variablesHash: string;

  /** Hash of the context */
  contextHash: string;

  /** Model ID */
  modelId: string;
}

/** Cache entry */
export interface PromptCacheEntry {
  /** The composed prompt */
  prompt: ComposedPrompt;

  /** When the entry was created */
  createdAt: number;

  /** TTL in ms */
  ttlMs: number;

  /** Number of times this entry was served */
  hitCount: number;
}
