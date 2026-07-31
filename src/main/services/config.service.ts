/**
 * Configuration Service.
 *
 * Manages application configuration in %LOCALAPPDATA%/ProjectRelay/config.json.
 * Handles loading, saving, migration, validation, import, and export.
 * API keys are NEVER stored here — they go through SecretService.
 */

import * as fs from 'fs/promises';
import * as path from 'path';
import { app } from 'electron';
import { type AppConfig, AppConfigSchema } from '../../shared/types/config.types';
import { DEFAULT_CONFIG } from '../../shared/constants/defaults';
import { ERROR_CODES, AppError } from '../../shared/constants/errors';
import { eventBus } from '../events/event-bus';
import type { LoggerService } from './logger.service';
import { BaseService } from './base.service';

const CONFIG_VERSION = 1;
const SOURCE = 'ConfigService';

export class ConfigService extends BaseService {
  private config: AppConfig;
  private configPath: string;
  private configDir: string;
  private logger: LoggerService;

  constructor(logger: LoggerService) {
    super(SOURCE);
    this.logger = logger;
    this.config = structuredClone(DEFAULT_CONFIG);

    const userDataPath = app.getPath('userData');
    this.configDir = path.join(userDataPath, 'ProjectRelay');
    this.configPath = path.join(this.configDir, 'config.json');
  }

  // ─── Lifecycle ─────────────────────────────────────────────────

  async initialize(): Promise<void> {
    await super.initialize();
    await this.ensureConfigDir();
    await this.load();
  }

  // ─── Public API ────────────────────────────────────────────────

  /**
   * Load configuration from disk.
   * Migrates if needed.
   */
  async load(): Promise<AppConfig> {
    try {
      try {
        await fs.access(this.configPath);
      } catch {
        this.logger.info(SOURCE, 'No config file found, using defaults');
        await this.saveFile(DEFAULT_CONFIG);
        return structuredClone(DEFAULT_CONFIG);
      }

      const raw = await fs.readFile(this.configPath, 'utf-8');
      const parsed = JSON.parse(raw) as unknown;

      const migrated = this.migrate(parsed);
      const result = AppConfigSchema.safeParse(migrated);

      if (!result.success) {
        this.logger.error(SOURCE, 'Config validation failed', result.error.issues);
        throw new AppError(ERROR_CODES.CONFIG_INVALID, 'Configuration is invalid');
      }

      this.config = result.data;
      this.logger.info(SOURCE, 'Configuration loaded successfully');
      this.health = 'healthy';
      return structuredClone(this.config);
    } catch (error) {
      if (error instanceof AppError) throw error;
      this.logger.error(SOURCE, 'Failed to load config', error);
      this.health = 'unhealthy';
      throw new AppError(ERROR_CODES.CONFIG_NOT_FOUND, 'Failed to load configuration');
    }
  }

  /**
   * Save configuration to disk and notify via event bus.
   */
  async save(config: AppConfig): Promise<void> {
    await this.saveFile(config);
    this.logger.info(SOURCE, 'Configuration saved');
    eventBus.emit('config:changed', { config: structuredClone(this.config) });
  }

  /**
   * Get current configuration (read-only copy).
   */
  getConfig(): AppConfig {
    return structuredClone(this.config);
  }

  /**
   * Update partial configuration.
   */
  async updateConfig(partial: Partial<AppConfig>): Promise<AppConfig> {
    const deepMerged = this.deepMerge(structuredClone(this.config), partial);
    const typed = deepMerged as AppConfig;
    await this.save(typed);
    return this.getConfig();
  }

  /**
   * Export configuration to a portable JSON string.
   * Strips secrets references (API key refs remain, raw secrets are never in config).
   */
  async exportConfig(): Promise<string> {
    try {
      const exportData = JSON.stringify(this.config, null, 2);
      this.logger.info(SOURCE, 'Configuration exported');
      return exportData;
    } catch (error) {
      throw new AppError(
        ERROR_CODES.CONFIG_EXPORT_FAILED,
        'Failed to export configuration',
        error as Error,
      );
    }
  }

  /**
   * Import configuration from a JSON string.
   * Validates the imported data before applying.
   */
  async importConfig(json: string): Promise<AppConfig> {
    try {
      const parsed = JSON.parse(json) as unknown;
      const result = AppConfigSchema.safeParse(parsed);
      if (!result.success) {
        throw new AppError(
          ERROR_CODES.CONFIG_IMPORT_FAILED,
          'Imported configuration is invalid',
          new Error(result.error.message),
        );
      }
      await this.save(result.data);
      this.logger.info(SOURCE, 'Configuration imported successfully');
      return this.getConfig();
    } catch (error) {
      if (error instanceof AppError) throw error;
      throw new AppError(
        ERROR_CODES.CONFIG_IMPORT_FAILED,
        'Failed to parse imported configuration',
        error as Error,
      );
    }
  }

  /**
   * Get the configuration schema version.
   */
  getVersion(): number {
    return this.config.version;
  }

  // ─── Private ───────────────────────────────────────────────────

  private async saveFile(config: AppConfig): Promise<void> {
    const result = AppConfigSchema.safeParse(config);
    if (!result.success) {
      throw new AppError(ERROR_CODES.CONFIG_INVALID, 'Cannot save invalid configuration');
    }

    this.config = result.data;
    await fs.writeFile(this.configPath, JSON.stringify(this.config, null, 2), 'utf-8');
  }

  private migrate(data: unknown): AppConfig {
    if (typeof data !== 'object' || data === null) {
      return structuredClone(DEFAULT_CONFIG);
    }

    const raw = data as Record<string, unknown>;
    const configVersion = (raw['version'] as number) ?? 0;

    if (configVersion < CONFIG_VERSION) {
      this.logger.info(SOURCE, `Migrating config from v${configVersion} to v${CONFIG_VERSION}`);
      raw['version'] = CONFIG_VERSION;
    }

    return raw as unknown as AppConfig;
  }

  private async ensureConfigDir(): Promise<void> {
    try {
      await fs.access(this.configDir);
    } catch {
      await fs.mkdir(this.configDir, { recursive: true });
    }
  }

  /** Deep merge partial config into existing config */
  private deepMerge(target: AppConfig, partial: Partial<AppConfig>): AppConfig {
    for (const key of Object.keys(partial) as Array<keyof AppConfig>) {
      const value = partial[key];
      if (value !== undefined) {
        if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
          const targetVal = target[key] as unknown;
          if (typeof targetVal === 'object' && targetVal !== null && !Array.isArray(targetVal)) {
            (target[key] as unknown) = {
              ...(targetVal as Record<string, unknown>),
              ...(value as unknown as Record<string, unknown>),
            };
          }
        } else {
          (target[key] as unknown) = value;
        }
      }
    }
    return target;
  }
}
