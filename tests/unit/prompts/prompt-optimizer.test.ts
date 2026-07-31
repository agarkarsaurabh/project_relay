import { describe, it, expect } from 'vitest';
import { PromptOptimizer } from '../../../src/main/prompts/prompt-optimizer';

describe('PromptOptimizer', () => {
  it('should remove trailing whitespace', () => {
    const optimizer = new PromptOptimizer();
    const result = optimizer.optimize('hello   \nworld   \n');
    expect(result.content).toBe('hello\nworld');
    expect(result.applied).toContain('trailing-whitespace');
  });

  it('should normalize line endings', () => {
    const optimizer = new PromptOptimizer();
    const result = optimizer.optimize('line1\r\nline2');
    expect(result.content).toBe('line1\nline2');
    expect(result.applied).toContain('line-endings');
  });

  it('should collapse blank lines', () => {
    const optimizer = new PromptOptimizer();
    const result = optimizer.optimize('a\n\n\n\n\nb');
    expect(result.content).toBe('a\n\nb');
    expect(result.applied).toContain('blank-lines');
  });

  it('should remove leading blank line', () => {
    const optimizer = new PromptOptimizer();
    const result = optimizer.optimize('\n\nHello');
    expect(result.content).toBe('Hello');
  });

  it('should remove trailing blank line', () => {
    const optimizer = new PromptOptimizer();
    const result = optimizer.optimize('Hello\n\n\n');
    expect(result.content).toBe('Hello');
  });

  it('should track chars removed', () => {
    const optimizer = new PromptOptimizer();
    const before = 'a   \n\n\nb';
    const result = optimizer.optimize(before);
    expect(result.charsRemoved).toBeGreaterThan(0);
  });

  it('should return no optimizations for clean input', () => {
    const optimizer = new PromptOptimizer();
    const result = optimizer.optimize('Hello world');
    expect(result.applied).toHaveLength(0);
    expect(result.charsRemoved).toBe(0);
  });

  it('should strip HTML tags', () => {
    const optimizer = new PromptOptimizer();
    const result = optimizer.stripHtml('<p>Hello <b>world</b></p>');
    expect(result).toBe('Hello world');
  });

  it('should normalize bullets', () => {
    const optimizer = new PromptOptimizer();
    const result = optimizer.normalizeBullets('* item\n+ item');
    expect(result).toBe('- item\n- item');
  });
});
