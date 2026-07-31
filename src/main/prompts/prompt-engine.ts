/**
 * Prompt Engine.
 *
 * Central intelligence layer for Project Relay.
 * Orchestrates the complete prompt pipeline:
 *
 * 1. Context Collection (ContextBuilder)
 * 2. Prompt Selection (PromptRegistry)
 * 3. Layer Composition (PromptComposer)
 * 4. Template Expansion (VariableResolver)
 * 5. Token Budgeting (TokenBudgetService)
 * 6. Validation (PromptValidator)
 * 7. Optimization (PromptOptimizer)
 * 8. Caching (PromptCache)
 *
 * The Prompt Engine is provider-independent.
 * All provider-specific formatting happens in the Provider Layer.
 */

import type {
  PromptContext,
  PromptVariables,
  ComposedPrompt,
  CompositionMetadata,
} from '../../shared/types/prompt.types';
import type { ProviderManager } from '../providers/provider-manager';
import type { LoggerService } from '../services/logger.service';
import type { EventBus } from '../events/event-bus';
import { BaseService } from '../services/base.service';
import { PromptRegistry } from './prompt-registry';
import { PromptLoader } from './prompt-loader';
import { PromptComposer, type ComposeOptions } from './prompt-composer';
import { VariableResolver } from './variable-resolver';
import { PromptOptimizer } from './prompt-optimizer';
import { PromptValidator } from './prompt-validator';
import { PromptCache } from './prompt-cache';
import { PromptDiagnostics } from './prompt-diagnostics';
import { ContextBuilder, type BuildContextOptions } from './context-builder';
import { TokenBudgetService } from './token-budget.service';
import { AppError, ERROR_CODES } from '../../shared/constants/errors';

const SOURCE = 'PromptEngine';

export interface PromptEngineResult {
  /** The composed prompt */
  prompt: ComposedPrompt;

  /** Whether the composition succeeded */
  success: boolean;

  /** Error if failed */
  error?: string;

  /** Composition diagnostics */
  diagnostics: CompositionMetadata;
}

export class PromptEngine extends BaseService {
  private logger: LoggerService;
  private eventBus: EventBus;

  public readonly registry: PromptRegistry;
  public readonly loader: PromptLoader;
  public readonly composer: PromptComposer;
  public readonly resolver: VariableResolver;
  public readonly optimizer: PromptOptimizer;
  public readonly validator: PromptValidator;
  public readonly cache: PromptCache;
  public readonly diagnostics: PromptDiagnostics;
  public readonly contextBuilder: ContextBuilder;
  public readonly tokenBudget: TokenBudgetService;

  constructor(
    _providerManager: ProviderManager,
    logger: LoggerService,
    eventBus: EventBus,
    registry?: PromptRegistry,
    loader?: PromptLoader,
  ) {
    super(SOURCE);
    this.logger = logger;
    this.eventBus = eventBus;

    // Diagnostics (created first so other components can use it)
    const cache = new PromptCache();
    this.cache = cache;

    this.registry = registry ?? new PromptRegistry();
    this.loader = loader ?? new PromptLoader(logger);
    this.resolver = new VariableResolver();
    this.optimizer = new PromptOptimizer();
    this.validator = new PromptValidator(this.registry);
    this.diagnostics = new PromptDiagnostics(this.registry, cache);

    const tokenBudget = new TokenBudgetService();
    this.tokenBudget = tokenBudget;

    this.composer = new PromptComposer(this.registry, this.resolver, this.optimizer, tokenBudget);

    this.contextBuilder = new ContextBuilder();
  }

  // ─── Lifecycle ──────────────────────────────────────────────

  async initialize(): Promise<void> {
    await super.initialize();
    await this.loadTemplates();
    this.health = 'healthy';
  }

  // ─── Public API ─────────────────────────────────────────────

  /**
   * Load prompt templates from the filesystem.
   */
  async loadTemplates(): Promise<number> {
    const templates = await this.loader.loadAll();
    this.registry.registerMany(templates);
    this.logger.info(SOURCE, `Loaded ${templates.length} prompt templates`);

    // Log missing system prompt
    const systemTemplates = this.registry.getByLayer('system');
    if (systemTemplates.length === 0) {
      this.logger.warn(SOURCE, 'No system prompt found — prompts will have no base instructions');
    }

    return templates.length;
  }

  /**
   * Build a context for prompt composition.
   */
  buildContext(options: BuildContextOptions): PromptContext {
    return this.contextBuilder.build(options);
  }

  /**
   * Compose a prompt from context and options.
   *
   * This is the main entry point for composing prompts.
   */
  async compose(options: {
    context: PromptContext;
    variables?: PromptVariables;
    overrides?: {
      role?: string;
      domain?: string;
      specializations?: string[];
      customSystemPrompt?: string;
      maxTokens?: number;
    };
  }): Promise<PromptEngineResult> {
    const startTime = performance.now();
    const { context, variables, overrides } = options;

    try {
      // 1. Build compose options from context + overrides
      const composeOptions: ComposeOptions = {
        role: overrides?.role ?? context.metadata.role,
        domain: overrides?.domain ?? context.metadata.domain,
        specializations: overrides?.specializations ?? context.metadata.specializations,
        customSystemPrompt: overrides?.customSystemPrompt,
        variables,
      };

      // 2. Compose the prompt layers
      const { system, composition } = this.composer.compose(context, composeOptions);

      // 3. Build user message from user input
      const user = context.userInput;

      // 4. Validate the composed prompt
      const validation = this.validator.validateComposed(system, user);

      if (!validation.valid) {
        this.diagnostics.recordValidationFailure();
        throw new AppError(
          ERROR_CODES.CONFIG_INVALID,
          `Prompt validation failed: ${validation.errors.map((e) => e.message).join(', ')}`,
        );
      }

      // 5. Estimate tokens
      const userTokenEstimate = this.tokenBudget.estimateTokens(user);
      const conversationTokens = context.conversationHistory.reduce(
        (sum, msg) => sum + this.tokenBudget.estimateTokens(msg.content),
        0,
      );
      const systemTokens = this.tokenBudget.estimateTokens(system);
      const totalTokens = systemTokens + userTokenEstimate + conversationTokens;
      const outputTokens = this.tokenBudget.getOutputBudget();
      const remainingTokens = Math.max(
        0,
        this.tokenBudget.getContextWindow() - totalTokens - outputTokens,
      );

      const tokenEstimate = {
        systemTokens,
        userTokens: userTokenEstimate,
        conversationTokens,
        totalTokens,
        outputTokens,
        remainingTokens,
      };

      // 6. Build the composed prompt
      const composedPrompt: ComposedPrompt = {
        system,
        user,
        messages: context.conversationHistory,
        images: context.screenshot
          ? [{ data: context.screenshot.data, mimeType: context.screenshot.mimeType }]
          : undefined,
        tokenEstimate,
        composition,
      };

      // 7. Record diagnostics
      this.diagnostics.recordComposition(
        performance.now() - startTime,
        composition.layersIncluded,
        composition.budgetExceeded,
        composition.cacheHit,
      );

      // 8. Emit event
      this.emitEvent('prompt:created', {
        layersIncluded: composition.layersIncluded,
        totalTokens,
        compositionTimeMs: composition.compositionTimeMs,
      });

      return {
        prompt: composedPrompt,
        success: true,
        diagnostics: composition,
      };
    } catch (error) {
      this.diagnostics.recordFailure();

      const appError =
        error instanceof AppError
          ? error
          : new AppError(
              ERROR_CODES.UNKNOWN_ERROR,
              `Prompt composition failed: ${(error as Error).message}`,
            );

      this.logger.error(SOURCE, 'Prompt composition failed', appError);

      return {
        prompt: {
          system: '',
          user: context?.userInput ?? '',
          messages: context?.conversationHistory ?? [],
          tokenEstimate: {
            systemTokens: 0,
            userTokens: 0,
            conversationTokens: 0,
            totalTokens: 0,
            outputTokens: 0,
            remainingTokens: 0,
          },
          composition: {
            versions: { system: '', role: '', domain: '', specialization: '' },
            variablesUsed: [],
            variablesMissing: [],
            layersIncluded: [],
            budgetExceeded: false,
            cacheHit: false,
            compositionTimeMs: performance.now() - startTime,
            optimizationsApplied: [],
          },
        },
        success: false,
        error: appError.userMessage,
        diagnostics: {
          versions: { system: '', role: '', domain: '', specialization: '' },
          variablesUsed: [],
          variablesMissing: [],
          layersIncluded: [],
          budgetExceeded: false,
          cacheHit: false,
          compositionTimeMs: performance.now() - startTime,
          optimizationsApplied: [],
        },
      };
    }
  }

  // ─── Private ────────────────────────────────────────────────

  private emitEvent(event: string, data: Record<string, unknown>): void {
    try {
      this.eventBus.emit(event as never, data as never);
    } catch {
      // Best-effort
    }
  }
}
