/**
 * Token Budget Service.
 *
 * Estimates token usage and manages token budgets.
 * Provider-independent — uses a simple estimation heuristic.
 *
 * Future: Can be extended with actual tokenizer (tiktoken, etc.)
 */

import type { TokenEstimate, ComposedPrompt } from '../../shared/types/prompt.types';

/** Approximate tokens per character (English text) */
const CHARS_PER_TOKEN = 4;

/** Output token reservation ratio (of total context) */
const OUTPUT_RATIO = 0.25;

/** Default context window (conservative) */
const DEFAULT_CONTEXT_WINDOW = 128_000;

export class TokenBudgetService {
  private contextWindow: number;
  private outputRatio: number;

  constructor(contextWindow?: number, outputRatio?: number) {
    this.contextWindow = contextWindow ?? DEFAULT_CONTEXT_WINDOW;
    this.outputRatio = outputRatio ?? OUTPUT_RATIO;
  }

  /**
   * Estimate token count for a text string.
   */
  estimateTokens(text: string): number {
    if (!text) return 0;
    return Math.ceil(text.length / CHARS_PER_TOKEN);
  }

  /**
   * Estimate tokens for a composed prompt.
   */
  estimateComposedPrompt(prompt: ComposedPrompt): TokenEstimate {
    const systemTokens = this.estimateTokens(prompt.system);
    const userTokens = this.estimateTokens(prompt.user);
    const conversationTokens = prompt.messages.reduce(
      (sum, msg) => sum + this.estimateTokens(msg.content),
      0,
    );

    const totalTokens = systemTokens + userTokens + conversationTokens;
    const outputTokens = Math.ceil(this.contextWindow * this.outputRatio);
    const remainingTokens = Math.max(0, this.contextWindow - totalTokens - outputTokens);

    return {
      systemTokens,
      userTokens,
      conversationTokens,
      totalTokens,
      outputTokens,
      remainingTokens,
    };
  }

  /**
   * Check if a prompt fits within the token budget.
   */
  fitsBudget(prompt: ComposedPrompt): boolean {
    const estimate = this.estimateComposedPrompt(prompt);
    return estimate.totalTokens <= this.contextWindow - estimate.outputTokens;
  }

  /**
   * Trim conversation history to fit within budget.
   * Keeps the most recent messages that fit.
   */
  trimConversationHistory(
    messages: Array<{ role: string; content: string }>,
    budgetTokens: number,
  ): Array<{ role: string; content: string }> {
    let totalTokens = 0;
    const trimmed: Array<{ role: string; content: string }> = [];

    // Iterate from newest to oldest
    for (let i = messages.length - 1; i >= 0; i--) {
      const msg = messages[i]!;
      const msgTokens = this.estimateTokens(msg.content);

      if (totalTokens + msgTokens > budgetTokens) break;

      totalTokens += msgTokens;
      trimmed.unshift(msg);
    }

    return trimmed;
  }

  /**
   * Get available output tokens.
   */
  getOutputBudget(): number {
    return Math.ceil(this.contextWindow * this.outputRatio);
  }

  /**
   * Get available input tokens (context window minus output reservation).
   */
  getInputBudget(): number {
    return this.contextWindow - this.getOutputBudget();
  }

  /**
   * Update the context window size.
   */
  setContextWindow(tokens: number): void {
    this.contextWindow = tokens;
  }

  /**
   * Get the current context window.
   */
  getContextWindow(): number {
    return this.contextWindow;
  }
}
