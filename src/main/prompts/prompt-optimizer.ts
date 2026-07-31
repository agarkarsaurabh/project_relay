/**
 * Prompt Optimizer.
 *
 * Lightweight optimization layer for composed prompts.
 * Normalizes whitespace, removes empty sections, and cleans up formatting.
 * Does not change semantic meaning.
 */

export interface OptimizationResult {
  /** Optimized content */
  content: string;

  /** Optimizations applied */
  applied: string[];

  /** Characters removed */
  charsRemoved: number;
}

export class PromptOptimizer {
  /**
   * Apply all optimizations to a prompt string.
   */
  optimize(content: string): OptimizationResult {
    const applied: string[] = [];
    let result = content;

    // Remove trailing whitespace per line
    const before1 = result;
    result = result.replace(/[ \t]+$/gm, '');
    if (result !== before1) applied.push('trailing-whitespace');

    // Normalize line endings (CRLF → LF)
    const before2 = result;
    result = result.replace(/\r\n/g, '\n');
    if (result !== before2) applied.push('line-endings');

    // Collapse 3+ consecutive blank lines into 2
    const before3 = result;
    result = result.replace(/\n{3,}/g, '\n\n');
    if (result !== before3) applied.push('blank-lines');

    // Remove leading blank line
    const before4 = result;
    result = result.replace(/^\n+/, '');
    if (result !== before4) applied.push('leading-blank');

    // Remove trailing blank lines
    const before5 = result;
    result = result.replace(/\n+$/, '');
    if (result !== before5) applied.push('trailing-blank');

    // Normalize multiple spaces (preserve code blocks)
    const before6 = result;
    result = result.replace(/^(?!```)[^\n]*[^ \n]\s{2,}[^\n]/gm, (line) => {
      // Only normalize spaces outside of code blocks (simple heuristic)
      return line.replace(/ {3,}/g, '  ');
    });
    if (result !== before6) applied.push('extra-spaces');

    const charsRemoved = content.length - result.length;

    return { content: result, applied, charsRemoved };
  }

  /**
   * Remove markdown heading trailing punctuation.
   */
  normalizeHeadings(content: string): string {
    return content.replace(/^(#{1,6}\s+.+?)(\s*[.:,;]+)\s*$/gm, '$1');
  }

  /**
   * Normalize bullet lists (consistent dash style).
   */
  normalizeBullets(content: string): string {
    return content.replace(/^(\s*)[*+]\s/gm, '$1- ');
  }

  /**
   * Remove HTML tags that some LLMs don't understand.
   */
  stripHtml(content: string): string {
    return content.replace(/<[^>]+>/g, '');
  }
}
