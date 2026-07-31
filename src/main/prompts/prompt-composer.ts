/**
 * Prompt Composer.
 *
 * Orchestrates the composition of layered prompts.
 * Loads system + role + domain + specialization layers,
 * resolves variables, and produces a final composed prompt.
 */

import type {
  PromptLayer,
  PromptVariables,
  PromptContext,
  CompositionMetadata,
  ConversationMessage,
} from '../../shared/types/prompt.types';
import type { PromptRegistry } from './prompt-registry';
import { VariableResolver } from './variable-resolver';
import { PromptOptimizer } from './prompt-optimizer';
import { TokenBudgetService } from './token-budget.service';

const SEPARATOR = '\n\n---\n\n';

export interface ComposeOptions {
  /** Role override (from settings) */
  role?: string;

  /** Domain override (from settings) */
  domain?: string;

  /** Specializations override (from settings) */
  specializations?: string[];

  /** Custom system prompt (replaces default) */
  customSystemPrompt?: string;

  /** Variables for template substitution */
  variables?: PromptVariables;

  /** Maximum tokens for conversation history */
  maxHistoryTokens?: number;
}

export class PromptComposer {
  private registry: PromptRegistry;
  private resolver: VariableResolver;
  private optimizer: PromptOptimizer;
  private tokenBudget: TokenBudgetService;

  constructor(
    registry: PromptRegistry,
    resolver: VariableResolver,
    optimizer: PromptOptimizer,
    tokenBudget: TokenBudgetService,
  ) {
    this.registry = registry;
    this.resolver = resolver;
    this.optimizer = optimizer;
    this.tokenBudget = tokenBudget;
  }

  /**
   * Compose a prompt from layers and context.
   */
  compose(
    context: PromptContext,
    options: ComposeOptions = {},
  ): { system: string; composition: CompositionMetadata } {
    const startTime = performance.now();
    const layers: PromptLayer[] = [];
    const versions: Record<PromptLayer, string> = {
      system: '',
      role: '',
      domain: '',
      specialization: '',
    };
    const variablesUsed: string[] = [];
    const variablesMissing: string[] = [];
    const optimizationsApplied: string[] = [];

    // ── Layer 1: System Prompt ────────────────────────────
    let systemPrompt: string;

    if (options.customSystemPrompt) {
      systemPrompt = options.customSystemPrompt;
      layers.push('system');
    } else {
      const systemTemplates = this.registry.getByLayer('system');
      if (systemTemplates.length > 0) {
        const template = systemTemplates[0]!;
        const resolved = this.resolver.resolve(
          template.content,
          this.buildVariables(context, options),
        );
        systemPrompt = resolved.content;
        variablesUsed.push(...resolved.resolved);
        variablesMissing.push(...resolved.missing);
        versions.system = template.metadata.version;
        layers.push('system');
      } else {
        systemPrompt = '';
      }
    }

    // ── Layer 2: Role ─────────────────────────────────────
    let rolePrompt = '';
    if (options.role) {
      const template = this.registry.getByLayerAndName('role', options.role);
      if (template) {
        const resolved = this.resolver.resolve(
          template.content,
          this.buildVariables(context, options),
        );
        rolePrompt = resolved.content;
        variablesUsed.push(...resolved.resolved);
        variablesMissing.push(...resolved.missing);
        versions.role = template.metadata.version;
        layers.push('role');
      }
    }

    // ── Layer 3: Domain ───────────────────────────────────
    let domainPrompt = '';
    if (options.domain) {
      const template = this.registry.getByLayerAndName('domain', options.domain);
      if (template) {
        const resolved = this.resolver.resolve(
          template.content,
          this.buildVariables(context, options),
        );
        domainPrompt = resolved.content;
        variablesUsed.push(...resolved.resolved);
        variablesMissing.push(...resolved.missing);
        versions.domain = template.metadata.version;
        layers.push('domain');
      }
    }

    // ── Layer 4: Specialization ───────────────────────────
    const specializationPrompts: string[] = [];
    if (options.specializations && options.specializations.length > 0) {
      for (const spec of options.specializations) {
        const template = this.registry.getByLayerAndName('specialization', spec);
        if (template) {
          const resolved = this.resolver.resolve(
            template.content,
            this.buildVariables(context, options),
          );
          specializationPrompts.push(resolved.content);
          variablesUsed.push(...resolved.resolved);
          variablesMissing.push(...resolved.missing);
          versions.specialization = template.metadata.version;
        }
      }
      if (specializationPrompts.length > 0) {
        layers.push('specialization');
      }
    }

    // ── Compose Layers ────────────────────────────────────
    const parts = [systemPrompt];
    if (rolePrompt) parts.push(rolePrompt);
    if (domainPrompt) parts.push(domainPrompt);
    if (specializationPrompts.length > 0) parts.push(specializationPrompts.join('\n\n'));

    let system = parts.join(SEPARATOR);

    // ── Optimize ──────────────────────────────────────────
    const optimized = this.optimizer.optimize(system);
    system = optimized.content;
    optimizationsApplied.push(...optimized.applied);

    // ── Trim conversation history ─────────────────────────
    let conversationHistory = [...context.conversationHistory];
    const maxHistoryTokens =
      options.maxHistoryTokens ?? Math.floor(this.tokenBudget.getInputBudget() * 0.3);

    if (conversationHistory.length > 0) {
      conversationHistory = this.tokenBudget.trimConversationHistory(
        conversationHistory as Array<{ role: string; content: string }>,
        maxHistoryTokens,
      ) as ConversationMessage[];
    }

    // ── Token estimation ──────────────────────────────────
    const systemTokens = this.tokenBudget.estimateTokens(system);
    const userTokens = this.tokenBudget.estimateTokens(context.userInput);
    const conversationTokens = conversationHistory.reduce(
      (sum, msg) => sum + this.tokenBudget.estimateTokens(msg.content),
      0,
    );

    const totalTokens = systemTokens + userTokens + conversationTokens;

    const compositionTimeMs = performance.now() - startTime;

    return {
      system,
      composition: {
        versions,
        variablesUsed: [...new Set(variablesUsed)],
        variablesMissing: [...new Set(variablesMissing)],
        layersIncluded: layers,
        budgetExceeded: totalTokens > this.tokenBudget.getInputBudget(),
        cacheHit: false,
        compositionTimeMs,
        optimizationsApplied,
      },
    };
  }

  // ─── Private ────────────────────────────────────────────────

  /**
   * Build a merged variables object from context and options.
   */
  private buildVariables(context: PromptContext, options: ComposeOptions): PromptVariables {
    return {
      language: context.metadata.language,
      domain: options.domain ?? context.metadata.domain,
      role: options.role ?? context.metadata.role,
      specializations: options.specializations ?? context.metadata.specializations,
      provider: context.providerName,
      model: context.modelId,
      ...context.extras,
    };
  }
}
