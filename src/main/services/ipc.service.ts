/**
 * IPC Service.
 *
 * Centralized handler registration for all Electron IPC channels.
 * All ipcMain.handle() calls go through this service.
 * Features: zod validation, typed error propagation, window-targeted routing.
 */

import { ipcMain } from 'electron';
import { AppConfigSchema } from '../../shared/types/config.types';
import { IPC_INVOKE_CHANNELS } from '../../shared/constants/ipc-channels';
import { ERROR_CODES, AppError, IpcError } from '../../shared/constants/errors';
import type { ConfigService } from './config.service';
import type { SecretService } from './secret.service';
import type { WindowService } from './window.service';
import type { LoggerService } from './logger.service';
import { BaseService } from './base.service';
import type { IpcEventMap } from '../../shared/types/ipc.types';
import type { ProviderManager } from '../providers/provider-manager';
import type { ProviderName } from '../../shared/types/provider.types';
import type { OverlayManager } from '../overlay/overlay-manager';
import type { TranscriptionManager } from '../audio/transcription-manager';

const SOURCE = 'IpcService';

/**
 * Determine which windows should receive a given IPC event.
 */
const EVENT_WINDOW_TARGETS: Record<string, 'all' | 'main' | 'overlay'> = {
  'transcript:updated': 'overlay',
  'response:chunk': 'overlay',
  'response:complete': 'overlay',
  'response:error': 'overlay',
  'session:state-changed': 'all',
  'provider:state-changed': 'main',
  'config:changed': 'main',
  'overlay:state-changed': 'overlay',
  'overlay:streaming-token': 'overlay',
  'overlay:streaming-complete': 'overlay',
  'overlay:display-error': 'overlay',
};

export class IpcService extends BaseService {
  private configService: ConfigService;
  private secretService: SecretService;
  private windowService: WindowService;
  private logger: LoggerService;
  private providerManager: ProviderManager;
  private overlayManager: OverlayManager;
  private transcriptionManager: TranscriptionManager;

  constructor(
    configService: ConfigService,
    secretService: SecretService,
    windowService: WindowService,
    logger: LoggerService,
    providerManager: ProviderManager,
    overlayManager: OverlayManager,
    transcriptionManager: TranscriptionManager,
  ) {
    super(SOURCE);
    this.configService = configService;
    this.secretService = secretService;
    this.windowService = windowService;
    this.logger = logger;
    this.providerManager = providerManager;
    this.overlayManager = overlayManager;
    this.transcriptionManager = transcriptionManager;
  }

  // ─── Lifecycle ─────────────────────────────────────────────────

  async start(): Promise<void> {
    await super.start();
    this.registerAll();
  }

  async stop(): Promise<void> {
    await super.stop();
  }

  // ─── Handler Registration ──────────────────────────────────────

  registerAll(): void {
    this.registerConfigHandlers();
    this.registerSessionHandlers();
    this.registerOverlayHandlers();
    this.registerProviderHandlers();
    this.registerScreenshotHandlers();
    this.registerHotkeyHandlers();
    this.registerDiagnosticsHandlers();

    this.logger.info(SOURCE, `Registered ${IPC_INVOKE_CHANNELS.length} IPC invoke handlers`);
    this.health = 'healthy';
  }

  // ─── Targeted Event Routing ────────────────────────────────────

  sendToRenderer<K extends keyof IpcEventMap>(channel: K, payload: IpcEventMap[K]): void {
    const target = EVENT_WINDOW_TARGETS[channel as string] ?? 'all';

    if (target === 'all' || target === 'main') {
      const mainWindow = this.windowService.getMainWindow();
      mainWindow?.webContents.send(channel, payload);
    }

    if (target === 'all' || target === 'overlay') {
      const overlayWindow = this.windowService.getOverlayWindow();
      overlayWindow?.webContents.send(channel, payload);
    }
  }

  // ─── Config ────────────────────────────────────────────────────

  private registerConfigHandlers(): void {
    ipcMain.handle('config:get', async () => {
      try {
        return this.success(this.configService.getConfig());
      } catch (error) {
        return this.failure(error);
      }
    });

    ipcMain.handle('config:set', async (_event, config: unknown) => {
      try {
        const result = AppConfigSchema.partial().safeParse(config);
        if (!result.success) {
          return this.failure(
            new IpcError(
              ERROR_CODES.IPC_INVALID_PAYLOAD,
              result.error.issues.map((i) => i.message).join(', '),
            ),
          );
        }
        await this.configService.updateConfig(result.data);
        return this.success(undefined);
      } catch (error) {
        return this.failure(error);
      }
    });

    ipcMain.handle('config:get-secret', async (_event, payload: unknown) => {
      try {
        const { key } = payload as { key: string };
        if (typeof key !== 'string' || !key) {
          return this.failure(new IpcError(ERROR_CODES.IPC_INVALID_PAYLOAD, 'Invalid key'));
        }
        const exists = await this.secretService.hasSecret(key);
        return this.success(exists);
      } catch (error) {
        return this.failure(error);
      }
    });

    ipcMain.handle('config:set-secret', async (_event, payload: unknown) => {
      try {
        const { key, value } = payload as { key: string; value: string };
        if (typeof key !== 'string' || typeof value !== 'string') {
          return this.failure(
            new IpcError(ERROR_CODES.IPC_INVALID_PAYLOAD, 'Invalid key or value'),
          );
        }
        await this.secretService.setSecret(key, value);
        return this.success(undefined);
      } catch (error) {
        return this.failure(error);
      }
    });

    ipcMain.handle('config:export', async () => {
      try {
        const json = await this.configService.exportConfig();
        return this.success(json);
      } catch (error) {
        return this.failure(error);
      }
    });

    ipcMain.handle('config:import', async (_event, json: unknown) => {
      try {
        if (typeof json !== 'string') {
          return this.failure(
            new IpcError(ERROR_CODES.IPC_INVALID_PAYLOAD, 'Invalid JSON payload'),
          );
        }
        await this.configService.importConfig(json);
        return this.success(undefined);
      } catch (error) {
        return this.failure(error);
      }
    });
  }

  // ─── Session ───────────────────────────────────────────────────

  private registerSessionHandlers(): void {
    ipcMain.handle('session:start', async () => {
      try {
        // Show overlay and start listening (single source of truth in OverlayManager)
        await this.overlayManager.startSession();
        return this.success({ state: 'listening' });
      } catch (error) {
        return this.failure(error);
      }
    });

    ipcMain.handle('session:stop', async () => {
      try {
        this.transcriptionManager.stopSession();
        this.overlayManager.hide();
        return this.success({ state: 'idle' });
      } catch (error) {
        return this.failure(error);
      }
    });

    ipcMain.handle('session:get-status', async () => {
      return this.success({ state: this.overlayManager.getState(), sessionId: null });
    });
  }

  // ─── Overlay ───────────────────────────────────────────────────

  private registerOverlayHandlers(): void {
    ipcMain.handle('overlay:toggle', async () => {
      this.overlayManager.toggle();
      return this.success(undefined);
    });

    ipcMain.handle('overlay:set-position', async (_event, payload: unknown) => {
      const { x, y } = payload as { x: number; y: number };
      const window = this.windowService.getOverlayWindow();
      if (window) window.setPosition(Math.round(x), Math.round(y));
      return this.success(undefined);
    });

    ipcMain.handle('overlay:set-size', async (_event, payload: unknown) => {
      const { width, height } = payload as { width: number; height: number };
      const window = this.windowService.getOverlayWindow();
      if (window) window.setSize(Math.round(width), Math.round(height));
      return this.success(undefined);
    });

    ipcMain.handle('overlay:set-opacity', async (_event, payload: unknown) => {
      const { opacity } = payload as { opacity: number };
      const window = this.windowService.getOverlayWindow();
      if (window) window.setOpacity(Math.min(1, Math.max(0.1, opacity)));
      return this.success(undefined);
    });

    ipcMain.handle('overlay:set-click-through', async (_event, payload: unknown) => {
      const { enabled } = payload as { enabled: boolean };
      const window = this.windowService.getOverlayWindow();
      if (window) window.setIgnoreMouseEvents(enabled);
      return this.success(undefined);
    });
  }

  // ─── Provider ──────────────────────────────────────────────────

  private registerProviderHandlers(): void {
    ipcMain.handle('provider:test-connection', async (_event, payload: unknown) => {
      try {
        const { providerName } = (payload ?? {}) as { providerName?: string };
        const config = this.configService.getConfig();

        let targetConfig: { name: ProviderName } | undefined;
        if (providerName) {
          // Specific provider requested (e.g., onboarding test) — find by name, any status
          targetConfig = config.providers.find((p) => p.name === providerName);
        } else {
          // No name — fall back to first enabled (SettingsApp default)
          targetConfig = config.providers.find((p) => p.enabled);
        }

        if (!targetConfig) {
          return this.success({ success: false, error: 'No enabled provider found' });
        }

        const result = await this.providerManager.testConnection(targetConfig.name);
        return this.success(result);
      } catch (error) {
        return this.failure(error);
      }
    });

    ipcMain.handle('provider:get-models', async (_event, payload: unknown) => {
      try {
        const { providerIndex } = (payload ?? {}) as { providerIndex?: number };
        const config = this.configService.getConfig();
        const providerConfigs = config.providers.filter((p) => p.enabled);
        const targetIndex = providerIndex ?? 0;
        const targetConfig = providerConfigs[targetIndex];

        if (!targetConfig) {
          return this.success([]);
        }

        const models = await this.providerManager.listModels(targetConfig.name);
        return this.success(models.map((m) => ({ id: m.id, name: m.name })));
      } catch (error) {
        return this.failure(error);
      }
    });

    ipcMain.handle('provider:health', async () => {
      try {
        const health = await this.providerManager.checkAllProviderHealth();
        return this.success(
          health.map((h) => ({
            provider: h.provider,
            health: h.health,
            latencyMs: h.latencyMs,
          })),
        );
      } catch (error) {
        return this.failure(error);
      }
    });

    ipcMain.handle('provider:metrics', async () => {
      try {
        const snapshot = this.providerManager.getMetrics().getSnapshot();
        return this.success(snapshot);
      } catch (error) {
        return this.failure(error);
      }
    });
  }

  // ─── Screenshot ────────────────────────────────────────────────

  private registerScreenshotHandlers(): void {
    ipcMain.handle('screenshot:capture', async () => {
      return this.notImplemented('screenshot:capture');
    });
  }

  // ─── Hotkey ────────────────────────────────────────────────────

  private registerHotkeyHandlers(): void {
    ipcMain.handle('hotkey:update', async (_event, payload: unknown) => {
      try {
        const bindings = payload as { action: string; accelerator: string; enabled: boolean }[];
        for (const binding of bindings) {
          this.overlayManager.hotkeyManager.updateBinding(
            binding.action as never,
            binding.accelerator,
            binding.enabled,
          );
        }
        return this.success(this.overlayManager.hotkeyManager.getRegistrations());
      } catch (error) {
        return this.failure(error);
      }
    });
  }

  // ─── Diagnostics ───────────────────────────────────────────────

  private registerDiagnosticsHandlers(): void {
    ipcMain.handle('diagnostics:get', async () => {
      try {
        return this.success({
          overlayState: this.overlayManager.getState(),
          hotkeys: this.overlayManager.hotkeyManager.getRegistrations(),
          overlayMetrics: this.overlayManager.metrics.getMetrics(),
          overlayHealth: this.overlayManager.diagnostics.getHealth(),
        });
      } catch (error) {
        return this.failure(error);
      }
    });
  }

  // ─── Response Helpers ──────────────────────────────────────────

  private success<T>(data: T): { success: true; data: T } {
    return { success: true, data };
  }

  private failure(error: unknown): { success: false; error: string; code: string } {
    if (error instanceof AppError) {
      this.logger.error(SOURCE, `IPC handler error: ${error.code} — ${error.message}`, error.cause);
      return { success: false, error: error.userMessage || error.message, code: error.code };
    }
    this.logger.error(SOURCE, 'IPC handler error', error);
    return { success: false, error: String(error), code: ERROR_CODES.UNKNOWN_ERROR };
  }

  private notImplemented(channel: string): { success: false; error: string; code: string } {
    this.logger.warn(SOURCE, `IPC handler not implemented: ${channel}`);
    return {
      success: false,
      error: `Not yet implemented: ${channel}`,
      code: ERROR_CODES.NOT_IMPLEMENTED,
    };
  }
}
