import { describe, it, expect } from 'vitest';
import { PromptValidator } from '../../../src/main/prompts/prompt-validator';
import { PromptRegistry } from '../../../src/main/prompts/prompt-registry';
import type { PromptTemplate } from '../../../src/shared/types/prompt.types';

function makeTemplate(id: string, content = '# Test\nContent'): PromptTemplate {
  return {
    metadata: {
      id,
      version: '1.0.0',
      layer: 'system',
      description: 'Test',
      requiredVariables: [],
      optionalVariables: {},
      tags: [],
      minimumCapabilities: [],
      compatibleModels: [],
      lastUpdated: '2026-01-01T00:00:00Z',
    },
    content,
    filePath: '/test.md',
    hash: 'abc',
  };
}

describe('PromptValidator', () => {
  it('should validate a valid template', () => {
    const registry = new PromptRegistry();
    const validator = new PromptValidator(registry);

    const result = validator.validateTemplate(makeTemplate('valid'));
    expect(result.valid).toBe(true);
  });

  it('should reject empty content', () => {
    const registry = new PromptRegistry();
    const validator = new PromptValidator(registry);

    const result = validator.validateTemplate(makeTemplate('empty', ''));
    expect(result.valid).toBe(false);
    expect(result.errors[0]!.code).toBe('EMPTY_CONTENT');
  });

  it('should validate composed prompt', () => {
    const registry = new PromptRegistry();
    const validator = new PromptValidator(registry);

    const valid = validator.validateComposed('System prompt', 'User message');
    expect(valid.valid).toBe(true);

    const empty = validator.validateComposed('', 'User message');
    expect(empty.valid).toBe(false);
    expect(empty.errors[0]!.code).toBe('EMPTY_SYSTEM');
  });

  it('should detect unresolved variables', () => {
    const registry = new PromptRegistry();
    const validator = new PromptValidator(registry);

    const result = validator.validateComposed('Hello {{name}}', 'User');
    expect(result.warnings.length).toBeGreaterThan(0);
  });

  it('should validate registry without duplicates', () => {
    const registry = new PromptRegistry();
    registry.register(makeTemplate('a'));
    registry.register(makeTemplate('b'));
    const validator = new PromptValidator(registry);

    const result = validator.validateRegistry();
    expect(result.valid).toBe(true);
  });

  it('should detect duplicate IDs via registerMany', () => {
    const registry = new PromptRegistry();
    const overwritten = registry.registerMany([makeTemplate('dup'), makeTemplate('dup')]);

    expect(overwritten).toContain('dup');
    expect(registry.size).toBe(1); // Last one wins
  });
});
