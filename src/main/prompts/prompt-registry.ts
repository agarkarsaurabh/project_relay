/**
 * Prompt Registry.
 *
 * Manages prompt templates. Handles loading, registration, lookup, and versioning.
 * Templates are loaded from the prompts/ directory and stored in memory.
 */

import type {
  PromptLayer,
  PromptTemplate,
  VariableDefinition,
} from '../../shared/types/prompt.types';
import type { Capability } from '../../shared/types/provider.types';
import { BaseService } from '../services/base.service';

const SOURCE = 'PromptRegistry';

export class PromptRegistry extends BaseService {
  /** Templates indexed by ID */
  private templates = new Map<string, PromptTemplate>();

  /** Templates indexed by layer for fast lookup */
  private byLayer = new Map<PromptLayer, PromptTemplate[]>();

  constructor() {
    super(SOURCE);
  }

  /**
   * Register a prompt template.
   */
  register(template: PromptTemplate): void {
    this.templates.set(template.metadata.id, template);

    const layerTemplates = this.byLayer.get(template.metadata.layer) ?? [];
    layerTemplates.push(template);
    this.byLayer.set(template.metadata.layer, layerTemplates);
  }

  /**
   * Register multiple templates at once.
   * Returns IDs that overwrote existing templates.
   */
  registerMany(templates: PromptTemplate[]): string[] {
    const overwritten: string[] = [];
    for (const t of templates) {
      if (this.templates.has(t.metadata.id)) overwritten.push(t.metadata.id);
      this.register(t);
    }
    return overwritten;
  }

  /**
   * Get a template by ID.
   */
  get(id: string): PromptTemplate | undefined {
    return this.templates.get(id);
  }

  /**
   * Get all templates for a specific layer.
   */
  getByLayer(layer: PromptLayer): PromptTemplate[] {
    return this.byLayer.get(layer) ?? [];
  }

  /**
   * Get a template by layer and name.
   * Matches template ID = `{layer}.{name}` (e.g., "role.interview").
   */
  getByLayerAndName(layer: PromptLayer, name: string): PromptTemplate | undefined {
    const id = `${layer}.${name}`;
    return this.templates.get(id);
  }

  /**
   * Find templates that support all given capabilities.
   */
  findByCapabilities(capabilities: Capability[]): PromptTemplate[] {
    return Array.from(this.templates.values()).filter((t) =>
      capabilities.every((cap) => t.metadata.minimumCapabilities.includes(cap)),
    );
  }

  /**
   * Find templates by tag.
   */
  findByTag(tag: string): PromptTemplate[] {
    return Array.from(this.templates.values()).filter((t) => t.metadata.tags.includes(tag));
  }

  /**
   * Get variable definitions for a template.
   */
  getVariableDefinitions(templateId: string): VariableDefinition[] {
    const template = this.templates.get(templateId);
    if (!template) return [];

    const defs: VariableDefinition[] = [];

    for (const name of template.metadata.requiredVariables) {
      defs.push({ name, required: true });
    }

    for (const [name, defaultVal] of Object.entries(template.metadata.optionalVariables)) {
      defs.push({ name, required: false, defaultValue: defaultVal });
    }

    return defs;
  }

  /**
   * Check if all required variables are satisfied.
   */
  validateVariables(
    templateId: string,
    variables: Record<string, unknown>,
  ): {
    valid: boolean;
    missing: string[];
  } {
    const defs = this.getVariableDefinitions(templateId);
    const missing = defs
      .filter((d) => d.required && (variables[d.name] === undefined || variables[d.name] === ''))
      .map((d) => d.name);

    return { valid: missing.length === 0, missing };
  }

  /**
   * Get all registered template IDs.
   */
  getRegisteredIds(): string[] {
    return Array.from(this.templates.keys());
  }

  /**
   * Get all templates.
   */
  getAll(): PromptTemplate[] {
    return Array.from(this.templates.values());
  }

  /**
   * Get the count of registered templates.
   */
  get size(): number {
    return this.templates.size;
  }

  /**
   * Unregister a template by ID.
   */
  unregister(id: string): boolean {
    const template = this.templates.get(id);
    if (!template) return false;

    this.templates.delete(id);

    const layerTemplates = this.byLayer.get(template.metadata.layer) ?? [];
    const index = layerTemplates.indexOf(template);
    if (index >= 0) layerTemplates.splice(index, 1);

    return true;
  }

  /**
   * Get diagnostics for this registry.
   */
  getDiagnostics(): {
    totalTemplates: number;
    byLayer: Record<PromptLayer, number>;
    templateIds: string[];
  } {
    const byLayer: Record<PromptLayer, number> = {
      system: 0,
      role: 0,
      domain: 0,
      specialization: 0,
    };

    for (const t of this.templates.values()) {
      byLayer[t.metadata.layer]++;
    }

    return {
      totalTemplates: this.templates.size,
      byLayer,
      templateIds: this.getRegisteredIds(),
    };
  }
}
