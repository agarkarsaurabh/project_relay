/**
 * Prompt Cache.
 *
 * In-memory cache for composed prompts.
 * Uses version + variables + context + model as the cache key.
 * Supports TTL-based invalidation and manual clearing.
 */

import * as crypto from 'crypto';
import type {
  ComposedPrompt,
  PromptCacheKey,
  PromptCacheEntry,
} from '../../shared/types/prompt.types';

/** Default TTL: 5 minutes */
const DEFAULT_TTL_MS = 5 * 60 * 1000;

/** Maximum cache entries */
const MAX_ENTRIES = 100;

export class PromptCache {
  private cache = new Map<string, PromptCacheEntry>();
  private defaultTtlMs: number;
  private maxEntries: number;

  /** Stats */
  private hits = 0;
  private misses = 0;

  constructor(defaultTtlMs?: number, maxEntries?: number) {
    this.defaultTtlMs = defaultTtlMs ?? DEFAULT_TTL_MS;
    this.maxEntries = maxEntries ?? MAX_ENTRIES;
  }

  /**
   * Get a cached prompt.
   */
  get(key: PromptCacheKey): ComposedPrompt | null {
    const hashKey = this.hashKey(key);
    const entry = this.cache.get(hashKey);

    if (!entry) {
      this.misses++;
      return null;
    }

    // Check TTL
    if (Date.now() - entry.createdAt > entry.ttlMs) {
      this.cache.delete(hashKey);
      this.misses++;
      return null;
    }

    entry.hitCount++;
    this.hits++;
    return entry.prompt;
  }

  /**
   * Store a prompt in the cache.
   */
  set(key: PromptCacheKey, prompt: ComposedPrompt, ttlMs?: number): void {
    const hashKey = this.hashKey(key);

    // Evict oldest if at capacity
    if (this.cache.size >= this.maxEntries && !this.cache.has(hashKey)) {
      const oldest = this.findOldest();
      if (oldest) this.cache.delete(oldest);
    }

    this.cache.set(hashKey, {
      prompt,
      createdAt: Date.now(),
      ttlMs: ttlMs ?? this.defaultTtlMs,
      hitCount: 0,
    });
  }

  /**
   * Check if a key exists and is valid.
   */
  has(key: PromptCacheKey): boolean {
    return this.get(key) !== null;
  }

  /**
   * Clear all cache entries.
   */
  clear(): void {
    this.cache.clear();
    this.hits = 0;
    this.misses = 0;
  }

  /**
   * Get cache hit ratio.
   */
  getHitRatio(): number {
    const total = this.hits + this.misses;
    return total === 0 ? 0 : this.hits / total;
  }

  /**
   * Get cache stats.
   */
  getStats(): {
    size: number;
    hits: number;
    misses: number;
    hitRatio: number;
  } {
    return {
      size: this.cache.size,
      hits: this.hits,
      misses: this.misses,
      hitRatio: this.getHitRatio(),
    };
  }

  // ─── Private ────────────────────────────────────────────────

  private hashKey(key: PromptCacheKey): string {
    const raw = `${key.versionsHash}:${key.variablesHash}:${key.contextHash}:${key.modelId}`;
    return crypto.createHash('sha256').update(raw).digest('hex').slice(0, 16);
  }

  private findOldest(): string | null {
    let oldest: string | null = null;
    let oldestTime = Infinity;

    for (const [key, entry] of this.cache) {
      if (entry.createdAt < oldestTime) {
        oldestTime = entry.createdAt;
        oldest = key;
      }
    }

    return oldest;
  }

  /**
   * Build a cache key from composition parameters.
   */
  static buildKey(
    versions: Record<string, string>,
    variables: Record<string, unknown>,
    contextHash: string,
    modelId: string,
  ): PromptCacheKey {
    return {
      versionsHash: PromptCache.hashObject(versions),
      variablesHash: PromptCache.hashObject(variables),
      contextHash,
      modelId,
    };
  }

  private static hashObject(obj: unknown): string {
    return crypto
      .createHash('sha256')
      .update(JSON.stringify(obj, Object.keys(obj as Record<string, unknown>).sort()))
      .digest('hex')
      .slice(0, 16);
  }
}
