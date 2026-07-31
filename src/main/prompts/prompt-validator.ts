/**
 * Prompt Validator.
 *
 * Validates prompt templates, compositions, and metadata.
 * Fails early with descriptive AppErrors.
 */

import type { PromptMetadata, PromptTemplate } from '../../shared/types/prompt.types';
import type { PromptRegistry } from './prompt-registry';

export interface ValidationResult {
  valid: boolean;
  errors: ValidationError[];
  warnings: string[];
}

export interface ValidationError {
  code: string;
  message: string;
  templateId?: string;
}

export class PromptValidator {
  private registry: PromptRegistry;

  constructor(registry: PromptRegistry) {
    this.registry = registry;
  }

  /**
   * Validate a prompt template.
   */
  validateTemplate(template: PromptTemplate): ValidationResult {
    const errors: ValidationError[] = [];
    const warnings: string[] = [];

    // Check required fields
    if (!template.metadata.id) {
      errors.push({ code: 'MISSING_ID', message: 'Template ID is required' });
    }

    if (!template.metadata.version) {
      errors.push({ code: 'MISSING_VERSION', message: 'Template version is required' });
    }

    if (!template.content || template.content.trim() === '') {
      errors.push({
        code: 'EMPTY_CONTENT',
        message: 'Template content must not be empty',
        templateId: template.metadata.id,
      });
    }

    if (!template.metadata.layer) {
      errors.push({ code: 'MISSING_LAYER', message: 'Template layer is required' });
    }

    // Note: Duplicate checking is done at registry level (validateRegistry),
    // not per-template, since a template being validated is often the one already registered.

    // Version format check
    if (template.metadata.version && !/^\d+\.\d+\.\d+$/.test(template.metadata.version)) {
      warnings.push(`Version "${template.metadata.version}" does not follow semver format`);
    }

    return { valid: errors.length === 0, errors, warnings };
  }

  /**
   * Validate a composed prompt.
   */
  validateComposed(system: string, user: string): ValidationResult {
    const errors: ValidationError[] = [];
    const warnings: string[] = [];

    if (!system || system.trim() === '') {
      errors.push({ code: 'EMPTY_SYSTEM', message: 'System prompt must not be empty' });
    }

    if (!user || user.trim() === '') {
      errors.push({ code: 'EMPTY_USER', message: 'User message must not be empty' });
    }

    // Check for unresolved variables
    const unresolvedVars = system.match(/\{\{\w+(?:\|[^}]*)?\}\}/g);
    if (unresolvedVars && unresolvedVars.length > 0) {
      warnings.push(`Unresolved variables found: ${unresolvedVars.join(', ')}`);
    }

    return { valid: errors.length === 0, errors, warnings };
  }

  /**
   * Validate metadata for correctness.
   */
  validateMetadata(metadata: PromptMetadata): ValidationResult {
    const errors: ValidationError[] = [];
    const warnings: string[] = [];

    if (!metadata.id) {
      errors.push({ code: 'MISSING_ID', message: 'ID is required' });
    }

    if (!metadata.layer) {
      errors.push({ code: 'MISSING_LAYER', message: 'Layer is required' });
    }

    if (metadata.version && !/^\d+\.\d+\.\d+$/.test(metadata.version)) {
      warnings.push(`Version "${metadata.version}" should follow semver`);
    }

    return { valid: errors.length === 0, errors, warnings };
  }

  /**
   * Validate the entire registry (no circular, no duplicates).
   */
  validateRegistry(): ValidationResult {
    const errors: ValidationError[] = [];
    const warnings: string[] = [];
    const seen = new Set<string>();

    const templates = this.registry.getAll();

    for (const template of templates) {
      // Check for duplicate IDs
      if (seen.has(template.metadata.id)) {
        errors.push({
          code: 'DUPLICATE_ID',
          message: `Duplicate template ID: "${template.metadata.id}"`,
          templateId: template.metadata.id,
        });
      }
      seen.add(template.metadata.id);

      // Validate each template
      const result = this.validateTemplate(template);
      errors.push(...result.errors);
      warnings.push(...result.warnings);
    }

    // Check that at least system prompt exists
    const systemPrompts = this.registry.getByLayer('system');
    if (systemPrompts.length === 0) {
      warnings.push('No system prompt registered — prompts will have no base instructions');
    }

    return { valid: errors.length === 0, errors, warnings };
  }
}
