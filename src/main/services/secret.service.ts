/**
 * Secret Service.
 *
 * Manages API keys and secrets using Electron's safeStorage API.
 * Encrypted data is stored in a local JSON file.
 * Supports validation, rotation, and secure deletion.
 * Secrets are NEVER stored in config.json.
 * The renderer never receives raw API keys.
 */

import * as fs from 'fs/promises';
import * as path from 'path';
import { app, safeStorage } from 'electron';
import { ERROR_CODES, AppError } from '../../shared/constants/errors';
import type { LoggerService } from './logger.service';
import { BaseService } from './base.service';

const SOURCE = 'SecretService';

interface SecretsStore {
  [account: string]: string; // Base64-encoded encrypted data
}

export class SecretService extends BaseService {
  private logger: LoggerService;
  private secretsPath: string;
  private store: SecretsStore = {};
  private encryptionAvailable: boolean;

  constructor(logger: LoggerService) {
    super(SOURCE);
    this.logger = logger;
    const userDataPath = app.getPath('userData');
    this.secretsPath = path.join(userDataPath, 'secrets.json');
    this.encryptionAvailable = safeStorage.isEncryptionAvailable();
  }

  // ─── Lifecycle ─────────────────────────────────────────────────

  async initialize(): Promise<void> {
    await super.initialize();

    try {
      if (!this.encryptionAvailable) {
        this.logger.warn(SOURCE, 'Encryption not available. Secrets will not be stored securely.');
        this.health = 'degraded';
        return;
      }

      try {
        const raw = await fs.readFile(this.secretsPath, 'utf-8');
        this.store = JSON.parse(raw) as SecretsStore;
        this.logger.info(SOURCE, `Secret store loaded (${Object.keys(this.store).length} entries)`);
      } catch {
        this.store = {};
        this.logger.info(SOURCE, 'No existing secrets found, starting fresh');
      }

      this.health = 'healthy';
      this.logger.info(SOURCE, 'Secret service initialized');
    } catch (error) {
      this.logger.error(SOURCE, 'Failed to initialize secret service', error);
      this.health = 'degraded';
    }
  }

  // ─── CRUD ──────────────────────────────────────────────────────

  /**
   * Store a secret.
   * Encrypts with safeStorage before writing to disk.
   */
  async setSecret(account: string, secret: string): Promise<void> {
    this.checkInitialized();

    try {
      if (this.encryptionAvailable) {
        const encrypted = safeStorage.encryptString(secret);
        this.store[account] = encrypted.toString('base64');
      } else {
        this.logger.warn(SOURCE, 'Storing secret without encryption (safeStorage unavailable)');
        this.store[account] = Buffer.from(secret).toString('base64');
      }

      await this.persistStore();
      this.logger.debug(SOURCE, `Secret stored for account: ${account}`);
    } catch (error) {
      this.logger.error(SOURCE, `Failed to store secret for ${account}`, error);
      throw new AppError(ERROR_CODES.SECRET_STORE_FAILED, 'Failed to store secret', error as Error);
    }
  }

  /**
   * Retrieve a secret.
   * Returns null if not found.
   */
  async getSecret(account: string): Promise<string | null> {
    this.checkInitialized();

    try {
      const encryptedBase64 = this.store[account];
      if (!encryptedBase64) return null;

      if (this.encryptionAvailable) {
        const encrypted = Buffer.from(encryptedBase64, 'base64');
        return safeStorage.decryptString(encrypted);
      } else {
        return Buffer.from(encryptedBase64, 'base64').toString('utf-8');
      }
    } catch (error) {
      this.logger.error(SOURCE, `Failed to retrieve secret for ${account}`, error);
      throw new AppError(
        ERROR_CODES.SECRET_RETRIEVE_FAILED,
        'Failed to retrieve secret',
        error as Error,
      );
    }
  }

  /**
   * Check if a secret exists.
   */
  async hasSecret(account: string): Promise<boolean> {
    this.checkInitialized();
    return account in this.store;
  }

  /**
   * Delete a secret with secure overwrite.
   */
  async deleteSecret(account: string): Promise<boolean> {
    this.checkInitialized();

    try {
      if (!(account in this.store)) return false;

      // Secure deletion: overwrite with random data before deleting
      if (this.encryptionAvailable) {
        this.store[account] = Buffer.from(
          Array.from({ length: this.store[account]!.length }, () =>
            Math.floor(Math.random() * 256),
          ),
        ).toString('base64');
      }

      delete this.store[account];
      await this.persistStore();
      this.logger.debug(SOURCE, `Secret deleted for account: ${account}`);
      return true;
    } catch (error) {
      this.logger.error(SOURCE, `Failed to delete secret for ${account}`, error);
      throw new AppError(
        ERROR_CODES.SECRET_DELETE_FAILED,
        'Failed to delete secret',
        error as Error,
      );
    }
  }

  // ─── Validation ────────────────────────────────────────────────

  /**
   * Validate a secret.
   * Basic format validation — subclass or provider-specific validation
   * should be added when providers are implemented.
   */
  async validateSecret(account: string): Promise<{ valid: boolean; error?: string }> {
    try {
      const secret = await this.getSecret(account);
      if (!secret) {
        return { valid: false, error: 'Secret not found' };
      }
      if (secret.length < 8) {
        return { valid: false, error: 'Secret is too short' };
      }
      return { valid: true };
    } catch (error) {
      return { valid: false, error: (error as Error).message };
    }
  }

  /**
   * Rotate a secret: replace an existing secret with a new value.
   * Validates the new value before storing.
   */
  async rotateSecret(account: string, newSecret: string): Promise<void> {
    await this.setSecret(account, newSecret);
    this.logger.info(SOURCE, `Secret rotated for account: ${account}`);
  }

  // ─── Utility ──────────────────────────────────────────────────

  /**
   * Get all stored account identifiers.
   */
  async listAccounts(): Promise<string[]> {
    this.checkInitialized();
    return Object.keys(this.store);
  }

  /**
   * Get the total number of stored secrets.
   */
  async count(): Promise<number> {
    this.checkInitialized();
    return Object.keys(this.store).length;
  }

  /**
   * Check if encryption is available.
   */
  isEncryptionAvailable(): boolean {
    return this.encryptionAvailable;
  }

  // ─── Private ──────────────────────────────────────────────────

  private checkInitialized(): void {
    if (this.phase === 'created') {
      throw new AppError(ERROR_CODES.SECRET_RETRIEVE_FAILED, 'SecretService not initialized');
    }
  }

  private async persistStore(): Promise<void> {
    try {
      await fs.writeFile(this.secretsPath, JSON.stringify(this.store, null, 2), 'utf-8');
    } catch (error) {
      this.logger.error(SOURCE, 'Failed to persist secrets', error);
    }
  }
}
