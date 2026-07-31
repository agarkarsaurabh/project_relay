import { describe, it, expect } from 'vitest';
import { PromptComposer } from '../../../src/main/prompts/prompt-composer';
import { PromptRegistry } from '../../../src/main/prompts/prompt-registry';
import { VariableResolver } from '../../../src/main/prompts/variable-resolver';
import { PromptOptimizer } from '../../../src/main/prompts/prompt-optimizer';
import { TokenBudgetService } from '../../../src/main/prompts/token-budget.service';
import type { PromptTemplate, PromptContext } from '../../../src/shared/types/prompt.types';

function makeTemplate(
  id: string,
  layer: PromptTemplate['metadata']['layer'],
  content: string,
): PromptTemplate {
  return {
    metadata: {
      id,
      version: '1.0.0',
      layer,
      description: `Template ${id}`,
      requiredVariables: [],
      optionalVariables: {},
      tags: [],
      minimumCapabilities: [],
      compatibleModels: [],
      lastUpdated: '2026-01-01T00:00:00Z',
    },
    content,
    filePath: `/prompts/${id}.md`,
    hash: `hash-${id}`,
  };
}

function makeContext(userInput = 'What is Spark?'): PromptContext {
  return {
    userInput,
    conversationHistory: [],
    metadata: { appVersion: '0.1.0', platform: 'win32', language: 'en' },
  };
}

describe('PromptComposer', () => {
  function createComposer(): { composer: PromptComposer; registry: PromptRegistry } {
    const registry = new PromptRegistry();
    registry.register(
      makeTemplate('system.md', 'system', '# System\nYou are a professional AI assistant.'),
    );
    registry.register(
      makeTemplate('role.interview', 'role', '# Role\nYou are an interview assistant.'),
    );
    registry.register(
      makeTemplate(
        'domain.data-engineering',
        'domain',
        '# Domain\nYou specialize in data engineering.',
      ),
    );
    registry.register(
      makeTemplate(
        'specialization.pyspark',
        'specialization',
        '# PySpark\nYou are an expert in PySpark.',
      ),
    );

    const composer = new PromptComposer(
      registry,
      new VariableResolver(),
      new PromptOptimizer(),
      new TokenBudgetService(128000),
    );

    return { composer, registry };
  }

  it('should compose system prompt only', () => {
    const { composer } = createComposer();
    const { system, composition } = composer.compose(makeContext());

    expect(system).toContain('professional AI assistant');
    expect(composition.layersIncluded).toContain('system');
  });

  it('should compose with role', () => {
    const { composer } = createComposer();
    const { system, composition } = composer.compose(makeContext(), { role: 'interview' });

    expect(system).toContain('interview assistant');
    expect(composition.layersIncluded).toContain('role');
  });

  it('should compose with domain', () => {
    const { composer } = createComposer();
    const { system, composition } = composer.compose(makeContext(), {
      role: 'interview',
      domain: 'data-engineering',
    });

    expect(system).toContain('data engineering');
    expect(composition.layersIncluded).toContain('domain');
  });

  it('should compose full hierarchy', () => {
    const { composer } = createComposer();
    const { system, composition } = composer.compose(makeContext(), {
      role: 'interview',
      domain: 'data-engineering',
      specializations: ['pyspark'],
    });

    expect(system).toContain('professional AI assistant');
    expect(system).toContain('interview assistant');
    expect(system).toContain('data engineering');
    expect(system).toContain('PySpark');
    expect(composition.layersIncluded).toHaveLength(4);
  });

  it('should track versions', () => {
    const { composer } = createComposer();
    const { composition } = composer.compose(makeContext(), { role: 'interview' });

    expect(composition.versions.system).toBe('1.0.0');
    expect(composition.versions.role).toBe('1.0.0');
  });

  it('should use custom system prompt', () => {
    const { composer } = createComposer();
    const { system } = composer.compose(makeContext(), {
      customSystemPrompt: 'Custom instructions here',
    });

    expect(system).toContain('Custom instructions here');
  });
});
