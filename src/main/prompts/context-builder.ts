/**
 * Context Builder.
 *
 * Builds the PromptContext for prompt composition.
 * Collects user input, conversation history, metadata, and optional extras.
 *
 * Designed for extension — future sources (clipboard, files, screenshots)
 * can be added without changing the interface.
 */

import type {
  PromptContext,
  ConversationMessage,
  ContextMetadata,
} from '../../shared/types/prompt.types';
import { BaseService } from '../services/base.service';

const SOURCE = 'ContextBuilder';

/** Options for building context */
export interface BuildContextOptions {
  /** User's input text */
  userInput: string;

  /** Conversation history */
  conversationHistory?: ConversationMessage[];

  /** Active provider name */
  providerName?: string;

  /** Active model ID */
  modelId?: string;

  /** Model context window */
  contextWindow?: number;

  /** Active role */
  role?: string;

  /** Active domain */
  domain?: string;

  /** Active specializations */
  specializations?: string[];

  /** Screenshot data */
  screenshot?: {
    data: string;
    mimeType: 'image/png' | 'image/jpeg';
  };

  /** Additional dynamic context */
  extras?: Record<string, unknown>;
}

export class ContextBuilder extends BaseService {
  /** Application metadata (set once at startup) */
  private metadata: ContextMetadata = {
    appVersion: '0.1.0',
    platform: process.platform,
    language: 'en',
  };

  constructor() {
    super(SOURCE);
  }

  /**
   * Set application metadata (called once at startup).
   */
  setMetadata(metadata: Partial<ContextMetadata>): void {
    this.metadata = { ...this.metadata, ...metadata };
  }

  /**
   * Build a PromptContext from options.
   */
  build(options: BuildContextOptions): PromptContext {
    return {
      userInput: options.userInput,
      conversationHistory: options.conversationHistory ?? [],
      metadata: {
        ...this.metadata,
        role: options.role,
        domain: options.domain,
        specializations: options.specializations,
      },
      providerName: options.providerName,
      modelId: options.modelId,
      contextWindow: options.contextWindow,
      capabilities: undefined, // Filled by PromptEngine from ProviderManager
      screenshot: options.screenshot,
      extras: options.extras,
    };
  }

  /**
   * Add conversation message to history.
   */
  addMessage(
    history: ConversationMessage[],
    message: ConversationMessage,
    maxMessages = 50,
  ): ConversationMessage[] {
    const updated = [...history, { ...message, timestamp: Date.now() }];

    // Trim to max size (keep most recent)
    if (updated.length > maxMessages) {
      return updated.slice(-maxMessages);
    }

    return updated;
  }
}
