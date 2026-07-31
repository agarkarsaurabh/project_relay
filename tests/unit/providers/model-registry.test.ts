import { describe, it, expect } from 'vitest';
import { ModelRegistry } from '../../../src/main/providers/model-registry';
import type { ModelMetadata } from '../../../src/shared/types/provider.types';

function makeModel(
  overrides: Partial<ModelMetadata> & { id: string; provider: string },
): ModelMetadata {
  return {
    name: overrides.id,
    contextWindow: 128_000,
    maxOutputTokens: 4096,
    capabilities: ['streaming'],
    latencyTier: 'standard',
    availability: 'available',
    ...overrides,
  };
}

describe('ModelRegistry', () => {
  it('should register and retrieve a model', () => {
    const registry = new ModelRegistry();
    registry.register(makeModel({ id: 'gpt-4o', provider: 'openai-compatible' }));

    const model = registry.getModel('gpt-4o');
    expect(model).toBeDefined();
    expect(model!.id).toBe('gpt-4o');
    expect(model!.provider).toBe('openai-compatible');
  });

  it('should register multiple models', () => {
    const registry = new ModelRegistry();
    registry.registerMany([
      makeModel({ id: 'm1', provider: 'a' }),
      makeModel({ id: 'm2', provider: 'a' }),
      makeModel({ id: 'm3', provider: 'b' }),
    ]);

    expect(registry.size).toBe(3);
  });

  it('should get models by provider', () => {
    const registry = new ModelRegistry();
    registry.registerMany([
      makeModel({ id: 'm1', provider: 'a' }),
      makeModel({ id: 'm2', provider: 'a' }),
      makeModel({ id: 'm3', provider: 'b' }),
    ]);

    const aModels = registry.getModelsByProvider('a');
    expect(aModels).toHaveLength(2);
  });

  it('should get models by capability', () => {
    const registry = new ModelRegistry();
    registry.register(
      makeModel({ id: 'm1', provider: 'a', capabilities: ['streaming', 'vision'] }),
    );
    registry.register(makeModel({ id: 'm2', provider: 'a', capabilities: ['streaming'] }));

    const visionModels = registry.getModelsByCapability('vision');
    expect(visionModels).toHaveLength(1);
    expect(visionModels[0]!.id).toBe('m1');
  });

  it('should search by name', () => {
    const registry = new ModelRegistry();
    registry.register(makeModel({ id: 'gpt-4o', provider: 'a', name: 'GPT-4o' }));
    registry.register(makeModel({ id: 'gemini-flash', provider: 'b', name: 'Gemini Flash' }));

    expect(registry.search('gpt')).toHaveLength(1);
    expect(registry.search('gemini')).toHaveLength(1);
    expect(registry.search('GPT')).toHaveLength(1);
  });

  it('should get best model by latency and cost', () => {
    const registry = new ModelRegistry();
    registry.register(makeModel({ id: 'slow-cheap', provider: 'a', latencyTier: 'slow' }));
    registry.register(makeModel({ id: 'fast-expensive', provider: 'a', latencyTier: 'fast' }));
    registry.register(makeModel({ id: 'standard', provider: 'a', latencyTier: 'standard' }));

    const best = registry.getBestModel(['streaming']);
    expect(best!.id).toBe('fast-expensive');
  });

  it('should prefer available models in best selection', () => {
    const registry = new ModelRegistry();
    registry.register(makeModel({ id: 'available', provider: 'a', availability: 'available' }));
    registry.register(
      makeModel({
        id: 'unavailable',
        provider: 'a',
        availability: 'unavailable',
        latencyTier: 'fast',
      }),
    );

    const best = registry.getBestModel(['streaming']);
    expect(best!.id).toBe('available');
  });

  it('should unregister by provider', () => {
    const registry = new ModelRegistry();
    registry.registerMany([
      makeModel({ id: 'm1', provider: 'a' }),
      makeModel({ id: 'm2', provider: 'b' }),
    ]);

    registry.unregisterByProvider('a');
    expect(registry.size).toBe(1);
    expect(registry.getModel('m1')).toBeUndefined();
  });

  it('should return empty when no models match', () => {
    const registry = new ModelRegistry();
    expect(registry.getBestModel(['vision'])).toBeUndefined();
    expect(registry.getModelsByProvider('nonexistent')).toHaveLength(0);
  });
});
