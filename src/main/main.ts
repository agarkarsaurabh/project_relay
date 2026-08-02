/**
 * Project Relay — Main Process Entry Point.
 *
 * All business logic lives here.
 * The renderer process is pure UI.
 *
 * Uses ServiceContainer for DI and ApplicationLifecycleService for startup/shutdown.
 *
 * FACTORY RULE: Factories create instances only. Do NOT call initialize() or start()
 * inside factories — the LifecycleService manages lifecycle in dependency order.
 */

import { app, BrowserWindow } from 'electron';
import * as path from 'path';
import { fileURLToPath } from 'url';
import { ServiceContainer } from './services/service-container';
import { ApplicationLifecycleService } from './services/lifecycle.service';
import { LoggerService } from './services/logger.service';
import { ConfigService } from './services/config.service';
import { SecretService } from './services/secret.service';
import { WindowService } from './services/window.service';
import { IpcService } from './services/ipc.service';
import { DiagnosticsService } from './services/diagnostics.service';
import { configureEventBusErrorHandler, eventBus } from './events/event-bus';
import { onAppError, AppError } from '../shared/constants/errors';

// Provider Layer
import { CapabilityRegistry } from './providers/capability-registry';
import { ModelRegistry } from './providers/model-registry';
import { ProviderRegistry } from './providers/provider-registry';
import { RequestRouter } from './providers/request-router';
import { ProviderManager } from './providers/provider-manager';
import { ProviderDiagnostics } from './providers/provider-diagnostics';
import { ProviderMetricsService } from './providers/provider-metrics';
import { getProviderDescriptors } from './providers/implementations/provider-factory';

// Prompt Engine
import { PromptEngine } from './prompts/prompt-engine';

// Audio Pipeline
import { TranscriptionManager } from './audio/transcription-manager';

// Overlay
import { OverlayManager } from './overlay/overlay-manager';

// Integration
import { EventBridge } from './services/event-bridge';
import { ApplicationStatusService } from './services/application-status.service';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const isDev = !app.isPackaged;
const SOURCE = 'Main';

// ─── Service Container ───────────────────────────────────────────

async function bootstrap(): Promise<void> {
  const container = new ServiceContainer();
  const logger = new LoggerService(isDev);

  logger.info(SOURCE, `Starting Project Relay (dev=${isDev})`);

  // Wire EventBus error handler
  configureEventBusErrorHandler((event, error) => {
    logger.error('EventBus', `Error in handler for "${event}"`, error);
  });

  // Wire global error handler
  onAppError((error: AppError) => {
    logger.error('Global', `[${error.code}] ${error.message}`, error.cause);
  });

  // ── Register Services (factories only — no lifecycle calls here) ──

  container.register('logger', async () => logger);

  container.register('config', async () => {
    const svc = new ConfigService(logger);
    return svc;
  });

  container.register('secret', async () => {
    const svc = new SecretService(logger);
    return svc;
  });

  container.register('window', async () => {
    const svc = new WindowService(logger);
    return svc;
  });

  container.register('diagnostics', async () => {
    const svc = new DiagnosticsService(container, logger);
    return svc;
  });

  // IPC — dependencies resolved via container (singletons)
  container.register('ipc', async () => {
    const config = await container.resolve<ConfigService>('config');
    const secret = await container.resolve<SecretService>('secret');
    const window = await container.resolve<WindowService>('window');
    const providerManager = await container.resolve<ProviderManager>('provider-manager');
    const overlayManager = await container.resolve<OverlayManager>('overlay-manager');
    const transcriptionManager =
      await container.resolve<TranscriptionManager>('transcription-manager');
    const svc = new IpcService(
      config,
      secret,
      window,
      logger,
      providerManager,
      overlayManager,
      transcriptionManager,
    );
    return svc;
  });

  // Provider Layer Registries — these are not BaseService, just plain objects
  container.register('capability-registry', async () => new CapabilityRegistry());
  container.register('model-registry', async () => new ModelRegistry());
  container.register('provider-registry', async () => {
    const capabilityRegistry = await container.resolve<CapabilityRegistry>('capability-registry');
    const registry = new ProviderRegistry(capabilityRegistry);

    // Register all provider descriptors
    const descriptors = getProviderDescriptors();
    for (const desc of descriptors) {
      try {
        registry.register(desc.name, desc.displayName, desc.factory, desc.capabilities);
      } catch (error) {
        logger.warn(SOURCE, `Failed to register provider ${desc.name}: ${error}`);
      }
    }

    return registry;
  });

  // Provider Routing
  container.register('request-router', async () => {
    const capabilityRegistry = await container.resolve<CapabilityRegistry>('capability-registry');
    const modelRegistry = await container.resolve<ModelRegistry>('model-registry');
    const providerRegistry = await container.resolve<ProviderRegistry>('provider-registry');
    return new RequestRouter(capabilityRegistry, modelRegistry, providerRegistry, logger);
  });

  container.register('provider-diagnostics', async () => {
    const providerRegistry = await container.resolve<ProviderRegistry>('provider-registry');
    const capabilityRegistry = await container.resolve<CapabilityRegistry>('capability-registry');
    const modelRegistry = await container.resolve<ModelRegistry>('model-registry');
    const diag = new ProviderDiagnostics(providerRegistry, capabilityRegistry, modelRegistry);
    return diag;
  });

  container.register('provider-metrics', async () => {
    const metrics = new ProviderMetricsService();
    return metrics;
  });

  container.register('prompt-engine', async () => {
    const providerManager = await container.resolve<ProviderManager>('provider-manager');
    const engine = new PromptEngine(providerManager, logger, eventBus);
    return engine;
  });

  container.register('transcription-manager', async () => {
    const promptEngine = await container.resolve<PromptEngine>('prompt-engine');
    const manager = new TranscriptionManager(logger, eventBus, promptEngine);
    return manager;
  });

  // Overlay Manager
  container.register('overlay-manager', async () => {
    const transcriptionManager =
      await container.resolve<TranscriptionManager>('transcription-manager');
    const manager = new OverlayManager(logger, eventBus, transcriptionManager);
    return manager;
  });

  // Application Status
  container.register('app-status', async () => {
    return new ApplicationStatusService(eventBus, logger);
  });

  // Event Bridge — forwards EventBus events to renderer IPC
  container.register('event-bridge', async () => {
    const ipcService = await container.resolve<IpcService>('ipc');
    return new EventBridge(eventBus, ipcService, logger);
  });

  // Provider Manager — core orchestrator
  container.register('provider-manager', async () => {
    const config = await container.resolve<ConfigService>('config');
    const secret = await container.resolve<SecretService>('secret');
    const providerRegistry = await container.resolve<ProviderRegistry>('provider-registry');
    const capabilityRegistry = await container.resolve<CapabilityRegistry>('capability-registry');
    const modelRegistry = await container.resolve<ModelRegistry>('model-registry');
    const requestRouter = await container.resolve<RequestRouter>('request-router');
    const providerDiagnostics =
      await container.resolve<ProviderDiagnostics>('provider-diagnostics');
    const providerMetrics = await container.resolve<ProviderMetricsService>('provider-metrics');
    const pm = new ProviderManager(
      config,
      secret,
      eventBus,
      logger,
      providerRegistry,
      capabilityRegistry,
      modelRegistry,
      requestRouter,
      providerDiagnostics,
      providerMetrics,
    );
    return pm;
  });

  // ── Lifecycle ────────────────────────────────────────────────────

  const lifecycle = new ApplicationLifecycleService(container, logger);

  lifecycle
    .register('logger', 'core')
    .register('config', 'core', ['logger'])
    .register('secret', 'core', ['logger'])
    .register('window', 'infrastructure', ['logger'])
    .register('diagnostics', 'infrastructure', ['logger', 'config'])
    .register('provider-diagnostics', 'infrastructure', ['logger'])
    .register('provider-metrics', 'infrastructure', ['logger'])
    .register('provider-manager', 'business', ['config', 'secret'])
    .register('prompt-engine', 'business', ['config', 'provider-manager'])
    .register('transcription-manager', 'business', ['prompt-engine'])
    .register('overlay-manager', 'business', ['logger', 'transcription-manager'])
    .register('ipc', 'business', [
      'config',
      'secret',
      'window',
      'provider-manager',
      'prompt-engine',
      'transcription-manager',
      'overlay-manager',
    ])
    .register('app-status', 'business', ['logger'])
    .register('event-bridge', 'infrastructure', ['ipc']);

  // ── Startup ──────────────────────────────────────────────────────

  try {
    await lifecycle.start();
    await createWindows(container);
    logger.info(SOURCE, 'Application ready');
  } catch (error) {
    logger.error(SOURCE, 'Failed to start application', error);
    app.quit();
  }

  // ── Shutdown ─────────────────────────────────────────────────────

  app.on('window-all-closed', () => {
    app.quit();
  });

  let isQuitting = false;

  app.on('before-quit', (event) => {
    if (isQuitting) return;
    isQuitting = true;

    logger.info(SOURCE, 'Application shutting down');
    event.preventDefault();

    lifecycle
      .stop()
      .then(() => {
        app.quit();
      })
      .catch((error) => {
        logger.error(SOURCE, 'Shutdown error', error);
        app.quit();
      });
  });
}

// ─── Window Creation ─────────────────────────────────────────────

async function createWindows(container: ServiceContainer): Promise<void> {
  const windowService = await container.resolve<WindowService>('window');

  const mainWindow = windowService.createMainWindow();

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools({ mode: 'detach' });
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
    // TEMPORARY production debugging — remove after verified
    mainWindow.webContents.openDevTools({ mode: 'detach' });
  }

  // Create overlay window
  windowService.createOverlayWindow();
  const overlayWindow = windowService.getOverlayWindow();
  if (overlayWindow) {
    if (isDev) {
      overlayWindow.loadURL('http://localhost:5173/#/overlay');
    } else {
      overlayWindow.loadFile(path.join(__dirname, '../dist/index.html'), {
        hash: '/overlay',
      });
      // TEMPORARY production debugging — remove after verified
      overlayWindow.webContents.openDevTools({ mode: 'detach' });
    }
  }
}

// ─── Boot ────────────────────────────────────────────────────────

app
  .whenReady()
  .then(bootstrap)
  .catch((error) => {
    console.error('Fatal: failed to bootstrap application:', error);
    app.quit();
  });

// ─── Security ────────────────────────────────────────────────────

app.on('web-contents-created', (_event, contents) => {
  contents.setWindowOpenHandler(() => ({ action: 'deny' }));
});

if (!isDev) {
  app.on('certificate-error', (event) => {
    event.preventDefault();
  });
}

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    // This path won't be hit on Windows, but included for cross-platform completeness
  }
});
