/**
 * Prompt Diagnostics.
 *
 * Provides runtime diagnostics for the Prompt Engine.
 * Tracks composition time, cache hits, validation failures, and more.
 */

import type { PromptLayer } from '../../shared/types/prompt.types';
import { BaseService } from '../services/base.service';
import type { PromptRegistry } from './prompt-registry';
import type { PromptCache } from './prompt-cache';

const SOURCE = 'PromptDiagnostics';

/** Composition metrics */
interface CompositionMetric {
  totalCompositions: number;
  successfulCompositions: number;
  failedCompositions: number;
  totalCompositionTimeMs: number;
  validationFailures: number;
  cacheHits: number;
  cacheMisses: number;
  budgetExceeded: number;
  layerUsage: Record<PromptLayer, number>;
}

function emptyMetric(): CompositionMetric {
  return {
    totalCompositions: 0,
    successfulCompositions: 0,
    failedCompositions: 0,
    totalCompositionTimeMs: 0,
    validationFailures: 0,
    cacheHits: 0,
    cacheMisses: 0,
    budgetExceeded: 0,
    layerUsage: { system: 0, role: 0, domain: 0, specialization: 0 },
  };
}

export interface DiagnosticsReport {
  registry: ReturnType<PromptRegistry['getDiagnostics']>;
  cache: ReturnType<PromptCache['getStats']>;
  metrics: CompositionMetric;
  averageCompositionTimeMs: number;
}

export class PromptDiagnostics extends BaseService {
  private registry: PromptRegistry;
  private cache: PromptCache;
  private metric: CompositionMetric = emptyMetric();

  constructor(registry: PromptRegistry, cache: PromptCache) {
    super(SOURCE);
    this.registry = registry;
    this.cache = cache;
  }

  /**
   * Record a successful composition.
   */
  recordComposition(
    timeMs: number,
    layersUsed: PromptLayer[],
    budgetExceeded: boolean,
    cacheHit: boolean,
  ): void {
    this.metric.totalCompositions++;
    this.metric.successfulCompositions++;
    this.metric.totalCompositionTimeMs += timeMs;
    if (budgetExceeded) this.metric.budgetExceeded++;
    if (cacheHit) this.metric.cacheHits++;
    else this.metric.cacheMisses++;

    for (const layer of layersUsed) {
      this.metric.layerUsage[layer]++;
    }
  }

  /**
   * Record a failed composition.
   */
  recordFailure(): void {
    this.metric.totalCompositions++;
    this.metric.failedCompositions++;
  }

  /**
   * Record a validation failure.
   */
  recordValidationFailure(): void {
    this.metric.validationFailures++;
  }

  /**
   * Get average composition time.
   */
  getAverageCompositionTimeMs(): number {
    if (this.metric.totalCompositions === 0) return 0;
    return Math.round(this.metric.totalCompositionTimeMs / this.metric.totalCompositions);
  }

  /**
   * Get full diagnostics report.
   */
  getDiagnostics(): DiagnosticsReport {
    return {
      registry: this.registry.getDiagnostics(),
      cache: this.cache.getStats(),
      metrics: { ...this.metric },
      averageCompositionTimeMs: this.getAverageCompositionTimeMs(),
    };
  }

  /**
   * Reset metrics.
   */
  reset(): void {
    this.metric = emptyMetric();
  }
}
