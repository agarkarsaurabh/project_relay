/**
 * Prompt Loader.
 *
 * Loads prompt templates from the filesystem.
 * Parses frontmatter metadata and content from Markdown files.
 * Computes content hashes for cache invalidation.
 */

import * as fs from 'fs/promises';
import * as path from 'path';
import * as crypto from 'crypto';
import type { PromptLayer, PromptMetadata, PromptTemplate } from '../../shared/types/prompt.types';
import type { Capability } from '../../shared/types/provider.types';
import { BaseService } from '../services/base.service';
import type { LoggerService } from '../services/logger.service';

const SOURCE = 'PromptLoader';

/** Default prompt directory (relative to app root) */
const DEFAULT_PROMPTS_DIR = 'prompts';

export class PromptLoader extends BaseService {
  private promptsDir: string;
  private logger: LoggerService;

  constructor(logger: LoggerService, promptsDir?: string) {
    super(SOURCE);
    this.logger = logger;
    this.promptsDir = promptsDir ?? DEFAULT_PROMPTS_DIR;
  }

  /**
   * Load all prompt templates from the prompts directory.
   */
  async loadAll(): Promise<PromptTemplate[]> {
    const templates: PromptTemplate[] = [];

    const layers: PromptLayer[] = ['system', 'role', 'domain', 'specialization'];

    for (const layer of layers) {
      const layerDir =
        layer === 'system' ? this.promptsDir : path.join(this.promptsDir, `${layer}s`);

      try {
        const layerTemplates = await this.loadLayer(layer, layerDir);
        templates.push(...layerTemplates);
      } catch (error) {
        // Directory may not exist for some layers — that's OK
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
          this.logger.warn(SOURCE, `Failed to load ${layer} prompts: ${error}`);
        }
      }
    }

    this.logger.info(SOURCE, `Loaded ${templates.length} prompt templates`);
    return templates;
  }

  /**
   * Load a single template file.
   */
  async loadFile(filePath: string): Promise<PromptTemplate> {
    const content = await fs.readFile(filePath, 'utf-8');
    const hash = crypto.createHash('sha256').update(content).digest('hex');
    const metadata = this.parseMetadata(filePath, content);

    return {
      metadata,
      content: this.extractContent(content),
      filePath,
      hash,
    };
  }

  // ─── Private ────────────────────────────────────────────────

  /**
   * Load all templates for a given layer from a directory.
   */
  private async loadLayer(layer: PromptLayer, dir: string): Promise<PromptTemplate[]> {
    const templates: PromptTemplate[] = [];

    let files: string[];
    try {
      files = await fs.readdir(dir);
    } catch {
      return templates;
    }

    for (const file of files) {
      if (!file.endsWith('.md')) continue;

      const filePath = path.join(dir, file);
      try {
        const template = await this.loadFile(filePath);

        // Override layer from directory structure
        template.metadata.layer = layer;

        templates.push(template);
      } catch (error) {
        this.logger.warn(SOURCE, `Failed to load ${filePath}: ${error}`);
      }
    }

    return templates;
  }

  /**
   * Parse metadata from a Markdown file.
   *
   * Supports two formats:
   * 1. YAML frontmatter between --- markers
   * 2. Auto-generated metadata from filename and content
   */
  private parseMetadata(filePath: string, content: string): PromptMetadata {
    const filename = path.basename(filePath, '.md');
    const dirname = path.basename(path.dirname(filePath));

    // Determine layer from directory
    let layer: PromptLayer = 'system';
    if (dirname === 'roles') layer = 'role';
    else if (dirname === 'domains') layer = 'domain';
    else if (dirname === 'specializations') layer = 'specialization';

    // Auto-generate ID from layer and filename
    const id = `${layer}.${filename}`;

    // Extract frontmatter if present
    const frontmatterMatch = content.match(/^---\n([\s\S]*?)\n---\n/);
    if (frontmatterMatch) {
      try {
        const fm = this.parseYamlLike(frontmatterMatch[1]!);
        return {
          id: (fm.id as string) ?? id,
          version: (fm.version as string) ?? '1.0.0',
          layer,
          description: (fm.description as string) ?? filename,
          requiredVariables: this.parseArray(fm.requiredVariables),
          optionalVariables: this.parseRecord(fm.optionalVariables),
          tags: this.parseArray(fm.tags),
          minimumCapabilities: this.parseArray(fm.minimumCapabilities) as Capability[],
          compatibleModels: this.parseArray(fm.compatibleModels),
          lastUpdated: (fm.lastUpdated as string) ?? new Date().toISOString(),
        };
      } catch {
        // Fall through to auto-generated metadata
      }
    }

    // Auto-generate metadata
    return {
      id,
      version: '1.0.0',
      layer,
      description: this.extractTitle(content) ?? filename,
      requiredVariables: [],
      optionalVariables: {},
      tags: [layer, filename],
      minimumCapabilities: [],
      compatibleModels: [],
      lastUpdated: new Date().toISOString(),
    };
  }

  /**
   * Extract content after metadata/title.
   */
  private extractContent(content: string): string {
    // Remove frontmatter
    const c = content.replace(/^---\n[\s\S]*?\n---\n/, '');
    // Trim leading/trailing whitespace
    return c.trim();
  }

  /**
   * Extract the first heading as the title.
   */
  private extractTitle(content: string): string | null {
    const match = content.match(/^#\s+(.+)$/m);
    return match ? match[1]!.trim() : null;
  }

  /**
   * Simple YAML-like parser for frontmatter (avoids external dependency).
   */
  private parseYamlLike(yaml: string): Record<string, unknown> {
    const result: Record<string, unknown> = {};
    let currentKey = '';
    let currentArray: string[] = [];

    for (const line of yaml.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;

      // Array item
      if (trimmed.startsWith('- ')) {
        currentArray.push(trimmed.slice(2).replace(/['"]/g, ''));
        continue;
      }

      // Key: value
      const colonIndex = trimmed.indexOf(':');
      if (colonIndex > 0) {
        // Save previous array if any
        if (currentKey && currentArray.length > 0) {
          result[currentKey] = currentArray;
          currentArray = [];
        }

        currentKey = trimmed.slice(0, colonIndex).trim();
        const value = trimmed.slice(colonIndex + 1).trim();

        if (value === '' || value === '[]') {
          currentArray = [];
        } else {
          result[currentKey] = value.replace(/['"]/g, '');
        }
      }
    }

    // Save last array
    if (currentKey && currentArray.length > 0) {
      result[currentKey] = currentArray;
    }

    return result;
  }

  private parseArray(value: unknown): string[] {
    if (Array.isArray(value)) return value.map(String);
    if (typeof value === 'string' && value) return [value];
    return [];
  }

  private parseRecord(value: unknown): Record<string, string> {
    if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
      return value as Record<string, string>;
    }
    return {};
  }
}
