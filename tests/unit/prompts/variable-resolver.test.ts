import { describe, it, expect } from 'vitest';
import { VariableResolver } from '../../../src/main/prompts/variable-resolver';
import type { PromptTemplate } from '../../../src/shared/types/prompt.types';

function makeTemplate(content: string, required: string[] = []): PromptTemplate {
  return {
    metadata: {
      id: 'test.template',
      version: '1.0.0',
      layer: 'system',
      description: 'Test',
      requiredVariables: required,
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

describe('VariableResolver', () => {
  it('should resolve variables', () => {
    const resolver = new VariableResolver();
    const result = resolver.resolve('Hello {{name}}, you are a {{role}} developer.', {
      name: 'Alice',
      role: 'backend',
    });

    expect(result.content).toBe('Hello Alice, you are a backend developer.');
    expect(result.resolved).toContain('name');
    expect(result.resolved).toContain('role');
    expect(result.missing).toHaveLength(0);
  });

  it('should use default values', () => {
    const resolver = new VariableResolver();
    const result = resolver.resolve('Language: {{lang|en}}', {});

    expect(result.content).toBe('Language: en');
    expect(result.usedDefaults).toContain('lang');
  });

  it('should report missing variables', () => {
    const resolver = new VariableResolver();
    const result = resolver.resolve('{{a}} and {{b}}', { a: '1' });

    expect(result.missing).toContain('b');
    expect(result.resolved).toContain('a');
  });

  it('should handle empty variables', () => {
    const resolver = new VariableResolver();
    const result = resolver.resolve('{{name}}', { name: '' });

    expect(result.missing).toContain('name');
  });

  it('should extract variable names', () => {
    const resolver = new VariableResolver();
    const vars = resolver.extractVariables('{{a}} and {{b|default}} and {{c}}');

    expect(vars).toContain('a');
    expect(vars).toContain('b');
    expect(vars).toContain('c');
  });

  it('should detect variables in content', () => {
    const resolver = new VariableResolver();
    expect(resolver.hasVariables('{{x}}')).toBe(true);
    expect(resolver.hasVariables('no variables here')).toBe(false);
  });

  it('should validate required variables from template', () => {
    const resolver = new VariableResolver();
    const template = makeTemplate('Hello {{name}}', ['name']);

    const valid = resolver.validateRequired(template, { name: 'Alice' });
    expect(valid.valid).toBe(true);

    const invalid = resolver.validateRequired(template, {});
    expect(invalid.valid).toBe(false);
    expect(invalid.missing).toContain('name');
  });

  it('should escape and unescape variables', () => {
    const resolver = new VariableResolver();
    const escaped = resolver.escape('Use {{braces}} for templates');
    expect(escaped).not.toContain('{{braces}}');

    const unescaped = resolver.unescape(escaped);
    expect(unescaped).toContain('{{braces}}');
  });

  it('should handle array variables', () => {
    const resolver = new VariableResolver();
    const result = resolver.resolve('Tech: {{tech}}', { tech: ['React', 'Node'] });
    expect(result.content).toBe('Tech: React, Node');
  });
});
