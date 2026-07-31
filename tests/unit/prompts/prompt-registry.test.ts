import { describe, it, expect } from 'vitest';
import { PromptRegistry } from '../../../src/main/prompts/prompt-registry';
import type { PromptTemplate } from '../../../src/shared/types/prompt.types';

function makeTemplate(
  id: string,
  layer: 'system' | 'role' | 'domain' | 'specialization' = 'system',
  tags: string[] = [],
): PromptTemplate {
  return {
    metadata: {
      id,
      version: '1.0.0',
      layer,
      description: `Template ${id}`,
      requiredVariables: [],
      optionalVariables: {},
      tags,
      minimumCapabilities: [],
      compatibleModels: [],
      lastUpdated: '2026-01-01T00:00:00Z',
    },
    content: `# ${id}\nContent for ${id}`,
    filePath: `/prompts/${id}.md`,
    hash: `hash-${id}`,
  };
}

describe('PromptRegistry', () => {
  it('should register and retrieve a template', () => {
    const registry = new PromptRegistry();
    const template = makeTemplate('system.md');
    registry.register(template);

    expect(registry.get('system.md')).toBe(template);
  });

  it('should get templates by layer', () => {
    const registry = new PromptRegistry();
    registry.register(makeTemplate('sys', 'system'));
    registry.register(makeTemplate('role1', 'role'));
    registry.register(makeTemplate('role2', 'role'));

    const roles = registry.getByLayer('role');
    expect(roles).toHaveLength(2);
  });

  it('should get by layer and name', () => {
    const registry = new PromptRegistry();
    registry.register(makeTemplate('role.interview', 'role'));

    const found = registry.getByLayerAndName('role', 'interview');
    expect(found).toBeDefined();
    expect(found!.metadata.id).toBe('role.interview');
  });

  it('should find by capabilities', () => {
    const registry = new PromptRegistry();
    const t = makeTemplate('test', 'system');
    t.metadata.minimumCapabilities = ['vision'];
    registry.register(t);

    expect(registry.findByCapabilities(['vision'])).toHaveLength(1);
    expect(registry.findByCapabilities(['tools'])).toHaveLength(0);
  });

  it('should find by tag', () => {
    const registry = new PromptRegistry();
    registry.register(makeTemplate('t1', 'role', ['interview']));
    registry.register(makeTemplate('t2', 'role', ['coding']));

    expect(registry.findByTag('interview')).toHaveLength(1);
  });

  it('should validate variables', () => {
    const registry = new PromptRegistry();
    const t = makeTemplate('test', 'system');
    t.metadata.requiredVariables = ['name', 'role'];
    registry.register(t);

    const valid = registry.validateVariables('test', { name: 'Alice', role: 'dev' });
    expect(valid.valid).toBe(true);

    const invalid = registry.validateVariables('test', { name: 'Alice' });
    expect(invalid.valid).toBe(false);
    expect(invalid.missing).toContain('role');
  });

  it('should unregister a template', () => {
    const registry = new PromptRegistry();
    registry.register(makeTemplate('rm', 'system'));
    registry.unregister('rm');

    expect(registry.get('rm')).toBeUndefined();
    expect(registry.size).toBe(0);
  });

  it('should report diagnostics', () => {
    const registry = new PromptRegistry();
    registry.register(makeTemplate('s1', 'system'));
    registry.register(makeTemplate('r1', 'role'));

    const diag = registry.getDiagnostics();
    expect(diag.totalTemplates).toBe(2);
    expect(diag.byLayer.system).toBe(1);
    expect(diag.byLayer.role).toBe(1);
  });
});
