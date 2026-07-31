import { describe, it, expect, beforeEach } from 'vitest';
import { PromptCache } from '../../../src/main/prompts/prompt-cache';
import type { ComposedPrompt } from '../../../src/shared/types/prompt.types';

function makeComposedPrompt(system = 'test system', user = 'test user'): ComposedPrompt {
  return {
    system,
    user,
    messages: [],
    tokenEstimate: {
      systemTokens: 10,
      userTokens: 5,
      conversationTokens: 0,
      totalTokens: 15,
      outputTokens: 100,
      remainingTokens: 7985,
    },
    composition: {
      versions: { system: '1.0.0', role: '', domain: '', specialization: '' },
      variablesUsed: [],
      variablesMissing: [],
      layersIncluded: ['system'],
      budgetExceeded: false,
      cacheHit: false,
      compositionTimeMs: 1,
      optimizationsApplied: [],
    },
  };
}

const key = {
  versionsHash: 'v1',
  variablesHash: 'var1',
  contextHash: 'ctx1',
  modelId: 'gpt-4o',
};

describe('PromptCache', () => {
  let cache: PromptCache;

  beforeEach(() => {
    cache = new PromptCache();
  });

  it('should return null on miss', () => {
    expect(cache.get(key)).toBeNull();
  });

  it('should store and retrieve', () => {
    const prompt = makeComposedPrompt();
    cache.set(key, prompt);

    const result = cache.get(key);
    expect(result).not.toBeNull();
    expect(result!.system).toBe('test system');
  });

  it('should return null for expired entries', () => {
    const prompt = makeComposedPrompt();
    cache.set(key, prompt, 1); // 1ms TTL

    // Wait for expiry
    const start = Date.now();
    while (Date.now() - start < 5) {
      /* busy wait */
    }

    expect(cache.get(key)).toBeNull();
  });

  it('should track hit/miss stats', () => {
    cache.set(key, makeComposedPrompt());

    cache.get(key); // hit
    cache.get({ ...key, modelId: 'different' }); // miss

    const stats = cache.getStats();
    expect(stats.hits).toBe(1);
    expect(stats.misses).toBe(1);
    expect(stats.hitRatio).toBeCloseTo(0.5);
  });

  it('should clear cache', () => {
    cache.set(key, makeComposedPrompt());
    cache.clear();

    expect(cache.get(key)).toBeNull();
    expect(cache.getStats().size).toBe(0);
  });

  it('should evict oldest when full', () => {
    const smallCache = new PromptCache(60000, 2); // max 2 entries

    smallCache.set({ ...key, modelId: 'a' }, makeComposedPrompt('a'));
    smallCache.set({ ...key, modelId: 'b' }, makeComposedPrompt('b'));
    smallCache.set({ ...key, modelId: 'c' }, makeComposedPrompt('c')); // evicts oldest

    expect(smallCache.getStats().size).toBe(2);
  });

  it('should has() check', () => {
    expect(cache.has(key)).toBe(false);
    cache.set(key, makeComposedPrompt());
    expect(cache.has(key)).toBe(true);
  });
});
