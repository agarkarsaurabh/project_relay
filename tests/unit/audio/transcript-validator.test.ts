import { describe, it, expect, beforeEach } from 'vitest';
import { TranscriptValidator } from '../../../src/main/audio/transcript-validator';

describe('TranscriptValidator', () => {
  let validator: TranscriptValidator;

  beforeEach(() => {
    validator = new TranscriptValidator();
  });

  it('should accept valid transcript', () => {
    const result = validator.validate('What is Apache Spark?', 0.9, Date.now());
    expect(result.valid).toBe(true);
    expect(result.cleaned).toBe('What is Apache Spark?');
    expect(result.reasons).toHaveLength(0);
  });

  it('should reject empty transcript', () => {
    const result = validator.validate('', 0.9, Date.now());
    expect(result.valid).toBe(false);
    expect(result.reasons).toContain('empty');
  });

  it('should reject whitespace-only transcript', () => {
    const result = validator.validate('   ', 0.9, Date.now());
    expect(result.valid).toBe(false);
    expect(result.reasons).toContain('empty');
  });

  it('should reject short transcript', () => {
    const result = validator.validate('a', 0.9, Date.now());
    expect(result.valid).toBe(false);
    expect(result.reasons).toContain('too-short');
  });

  it('should reject low confidence transcript', () => {
    const result = validator.validate('What is Spark?', 0.1, Date.now());
    expect(result.valid).toBe(false);
    expect(result.reasons).toContain('low-confidence');
  });

  it('should detect duplicate transcript', () => {
    const now = Date.now();
    validator.validate('What is Spark?', 0.9, now);
    const result = validator.validate('What is Spark?', 0.9, now + 1000);
    expect(result.valid).toBe(false);
    expect(result.reasons).toContain('duplicate');
  });

  it('should not flag duplicate outside time window', () => {
    const t1 = 1_000_000;
    const t2 = 1_010_000; // 10 seconds later — well outside 5s window
    validator.validate('What is Spark?', 0.9, t1);
    const result = validator.validate('What is Spark?', 0.9, t2);
    expect(result.reasons).not.toContain('duplicate');
  });

  it('should detect excessive repetition', () => {
    const result = validator.validate('the the the the the', 0.9, Date.now());
    expect(result.valid).toBe(false);
    expect(result.reasons).toContain('excessive-repetition');
  });

  it('should clean whitespace', () => {
    const result = validator.validate('  What   is   Spark?  ', 0.9, Date.now());
    expect(result.cleaned).toBe('What is Spark?');
  });

  it('should clean null bytes', () => {
    const result = validator.validate('What\0 is\0 Spark?', 0.9, Date.now());
    expect(result.cleaned).toBe('What is Spark?');
  });

  it('should reset tracking', () => {
    validator.validate('Hello world', 0.9, Date.now());
    validator.reset();

    const result = validator.validate('Hello world', 0.9, Date.now() + 100);
    expect(result.reasons).not.toContain('duplicate');
  });

  it('should combine multiple rejection reasons', () => {
    const result = validator.validate('x', 0.05, Date.now());
    expect(result.reasons.length).toBeGreaterThanOrEqual(2);
  });
});
