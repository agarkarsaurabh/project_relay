/**
 * Variable Resolver.
 *
 * Resolves variable placeholders in prompt templates.
 * Supports required/optional variables, defaults, escaping, and validation.
 *
 * Variable syntax: {{variableName}} or {{variableName|defaultValue}}
 */

import type { PromptTemplate, PromptVariables } from '../../shared/types/prompt.types';

/** Regex for variable placeholders: {{name}} or {{name|default}} */
const VARIABLE_REGEX = /\{\{(\w+)(?:\|([^}]*))?\}\}/g;

export interface ResolveResult {
  /** Resolved content */
  content: string;

  /** Variables that were resolved */
  resolved: string[];

  /** Required variables that were missing (no default provided) */
  missing: string[];

  /** Optional variables that used defaults */
  usedDefaults: string[];
}

export class VariableResolver {
  /**
   * Resolve all variables in a template's content.
   */
  resolve(content: string, variables: PromptVariables): ResolveResult {
    const resolved: string[] = [];
    const missing: string[] = [];
    const usedDefaults: string[] = [];

    const result = content.replace(
      VARIABLE_REGEX,
      (match, name: string, defaultVal: string | undefined) => {
        const value = variables[name];

        // Variable is provided
        if (value !== undefined && value !== '') {
          const strValue = Array.isArray(value) ? value.join(', ') : String(value);
          resolved.push(name);
          return strValue;
        }

        // Default value available
        if (defaultVal !== undefined && defaultVal !== '') {
          usedDefaults.push(name);
          return defaultVal;
        }

        // Missing
        missing.push(name);
        return match; // Leave placeholder unchanged
      },
    );

    return { content: result, resolved, missing, usedDefaults };
  }

  /**
   * Extract all variable names from a template.
   */
  extractVariables(content: string): string[] {
    const vars = new Set<string>();
    let match: RegExpExecArray | null;

    // Reset regex
    VARIABLE_REGEX.lastIndex = 0;

    while ((match = VARIABLE_REGEX.exec(content)) !== null) {
      vars.add(match[1]!);
    }

    return Array.from(vars);
  }

  /**
   * Check if a template has any variables.
   */
  hasVariables(content: string): boolean {
    VARIABLE_REGEX.lastIndex = 0;
    return VARIABLE_REGEX.test(content);
  }

  /**
   * Validate that all required variables are provided.
   */
  validateRequired(
    template: PromptTemplate,
    variables: PromptVariables,
  ): {
    valid: boolean;
    missing: string[];
  } {
    const missing = template.metadata.requiredVariables.filter(
      (name) => variables[name] === undefined || variables[name] === '',
    );

    return { valid: missing.length === 0, missing };
  }

  /**
   * Get variable names used in a template.
   */
  getTemplateVariables(template: PromptTemplate): string[] {
    return this.extractVariables(template.content);
  }

  /**
   * Escape variable placeholders in text (prevent resolution).
   * Useful for including literal {{ }} in prompts.
   */
  escape(text: string): string {
    return text.replace(/\{\{/g, '\\{\\{').replace(/\}\}/g, '\\}\\}');
  }

  /**
   * Unescape previously escaped variable placeholders.
   */
  unescape(text: string): string {
    return text.replace(/\\\{\\\{/g, '{{').replace(/\\\}\\\}/g, '}}');
  }
}
