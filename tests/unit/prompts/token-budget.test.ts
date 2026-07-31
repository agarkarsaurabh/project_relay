import { describe, it, expect } from 'vitest';
import { TokenBudgetService } from '../../../src/main/prompts/token-budget.service';
import type { ComposedPrompt } from '../../../src/shared/types/prompt.types';

function makePrompt(
  system: string,
  user: string,
  messages: Array<{ role: string; content: string }> = [],
): ComposedPrompt {
  return {
    system,
    user,
    messages,
    tokenEstimate: {
      systemTokens: 0,
      userTokens: 0,
      conversationTokens: 0,
      totalTokens: 0,
      outputTokens: 0,
      remainingTokens: 0,
    },
    composition: {
      versions: { system: '1.0.0', role: '', domain: '', specialization: '' },
      variablesUsed: [],
      variablesMissing: [],
      layersIncluded: ['system'],
      budgetExceeded: false,
      cacheHit: false,
      compositionTimeMs: 0,
      optimizationsApplied: [],
    },
  };
}

describe('TokenBudgetService', () => {
  it('should estimate tokens for empty string', () => {
    const service = new TokenBudgetService();
    expect(service.estimateTokens('')).toBe(0);
  });

  it('should estimate tokens for simple text', () => {
    const service = new TokenBudgetService();
    const tokens = service.estimateTokens('Hello world');
    expect(tokens).toBeGreaterThan(0);
    expect(tokens).toBeLessThanOrEqual(5); // ~11 chars / 4 = 3
  });

  it('should estimate composed prompt tokens', () => {
    const service = new TokenBudgetService();
    const prompt = makePrompt('System instructions here', 'User question', [
      { role: 'user', content: 'Previous question' },
      { role: 'assistant', content: 'Previous answer' },
    ]);

    const estimate = service.estimateComposedPrompt(prompt);
    expect(estimate.systemTokens).toBeGreaterThan(0);
    expect(estimate.userTokens).toBeGreaterThan(0);
    expect(estimate.conversationTokens).toBeGreaterThan(0);
    expect(estimate.totalTokens).toBe(
      estimate.systemTokens + estimate.userTokens + estimate.conversationTokens,
    );
  });

  it('should check if prompt fits budget', () => {
    const service = new TokenBudgetService(1000);
    const small = makePrompt('Short', 'Short');
    const big = makePrompt('x'.repeat(10000), 'y'.repeat(10000));

    expect(service.fitsBudget(small)).toBe(true);
    expect(service.fitsBudget(big)).toBe(false);
  });

  it('should trim conversation history', () => {
    const service = new TokenBudgetService();
    const messages = Array.from({ length: 20 }, (_, i) => ({
      role: 'user',
      content: `Message ${i}: ${'word '.repeat(10)}`,
    }));

    const trimmed = service.trimConversationHistory(messages, 200);
    expect(trimmed.length).toBeLessThan(20);
    // Most recent messages should be kept
    expect(trimmed[trimmed.length - 1]!.content).toContain('Message 19');
  });

  it('should return output and input budgets', () => {
    const service = new TokenBudgetService(100000);
    expect(service.getOutputBudget()).toBe(25000);
    expect(service.getInputBudget()).toBe(75000);
  });

  it('should update context window', () => {
    const service = new TokenBudgetService();
    service.setContextWindow(200000);
    expect(service.getContextWindow()).toBe(200000);
  });
});
