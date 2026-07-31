import { describe, it, expect } from 'vitest';
import { ContextBuilder } from '../../../src/main/prompts/context-builder';

describe('ContextBuilder', () => {
  it('should build context from options', () => {
    const builder = new ContextBuilder();
    const context = builder.build({ userInput: 'Hello' });

    expect(context.userInput).toBe('Hello');
    expect(context.conversationHistory).toHaveLength(0);
    expect(context.metadata.platform).toBeDefined();
  });

  it('should include conversation history', () => {
    const builder = new ContextBuilder();
    const history = [{ role: 'user' as const, content: 'Before' }];
    const context = builder.build({ userInput: 'Now', conversationHistory: history });

    expect(context.conversationHistory).toHaveLength(1);
    expect(context.conversationHistory[0]!.content).toBe('Before');
  });

  it('should include metadata from overrides', () => {
    const builder = new ContextBuilder();
    builder.setMetadata({ language: 'es' });
    const context = builder.build({ userInput: 'Hola', role: 'coding', domain: 'frontend' });

    expect(context.metadata.language).toBe('es');
    expect(context.metadata.role).toBe('coding');
    expect(context.metadata.domain).toBe('frontend');
  });

  it('should add messages with timestamps', () => {
    const builder = new ContextBuilder();
    const history = builder.addMessage([], { role: 'user', content: 'Q1' });
    expect(history).toHaveLength(1);
    expect(history[0]!.timestamp).toBeDefined();
  });

  it('should trim history to max messages', () => {
    const builder = new ContextBuilder();
    let history: Array<{ role: 'user'; content: string; timestamp?: number }> = [];
    for (let i = 0; i < 60; i++) {
      history = builder.addMessage(history, { role: 'user', content: `msg ${i}` }, 50);
    }
    expect(history.length).toBe(50);
  });

  it('should include provider and model', () => {
    const builder = new ContextBuilder();
    const context = builder.build({
      userInput: 'test',
      providerName: 'gemini',
      modelId: 'gemini-2.0-flash',
    });

    expect(context.providerName).toBe('gemini');
    expect(context.modelId).toBe('gemini-2.0-flash');
  });
});
