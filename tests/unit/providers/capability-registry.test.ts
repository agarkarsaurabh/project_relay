import { describe, it, expect } from 'vitest';
import { CapabilityRegistry } from '../../../src/main/providers/capability-registry';

describe('CapabilityRegistry', () => {
  it('should register and query capabilities', () => {
    const registry = new CapabilityRegistry();
    registry.register('openai-compatible', ['streaming', 'vision']);

    expect(registry.getCapabilities('openai-compatible')).toEqual(['streaming', 'vision']);
    expect(registry.hasCapability('openai-compatible', 'streaming')).toBe(true);
    expect(registry.hasCapability('openai-compatible', 'tools')).toBe(false);
  });

  it('should find providers by capability', () => {
    const registry = new CapabilityRegistry();
    registry.register('openai-compatible', ['streaming', 'vision']);
    registry.register('gemini', ['streaming', 'vision', 'long-context']);

    expect(registry.getProvidersWithCapability('vision')).toHaveLength(2);
    expect(registry.getProvidersWithCapability('long-context')).toEqual(['gemini']);
  });

  it('should check all capabilities', () => {
    const registry = new CapabilityRegistry();
    registry.register('gemini', ['streaming', 'vision', 'long-context']);

    expect(registry.hasAllCapabilities('gemini', ['streaming', 'vision'])).toBe(true);
    expect(registry.hasAllCapabilities('gemini', ['streaming', 'tools'])).toBe(false);
  });

  it('should find providers for capabilities', () => {
    const registry = new CapabilityRegistry();
    registry.register('openai-compatible', ['streaming']);
    registry.register('gemini', ['streaming', 'vision']);

    expect(registry.getProvidersForCapabilities(['streaming', 'vision'])).toEqual(['gemini']);
  });

  it('should return empty arrays for unknown providers', () => {
    const registry = new CapabilityRegistry();
    expect(registry.getCapabilities('unknown')).toEqual([]);
    expect(registry.hasCapability('unknown', 'streaming')).toBe(false);
  });

  it('should support unregister', () => {
    const registry = new CapabilityRegistry();
    registry.register('openai-compatible', ['streaming']);
    registry.unregister('openai-compatible');

    expect(registry.getRegisteredProviders()).toHaveLength(0);
  });

  it('should list all capabilities', () => {
    const registry = new CapabilityRegistry();
    registry.register('a', ['streaming']);
    registry.register('b', ['streaming', 'vision', 'tools']);

    const all = registry.getAllCapabilities();
    expect(all).toContain('streaming');
    expect(all).toContain('vision');
    expect(all).toContain('tools');
    expect(all).toHaveLength(3);
  });
});
