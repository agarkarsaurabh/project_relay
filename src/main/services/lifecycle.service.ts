/**
 * Application Lifecycle Service.
 *
 * Orchestrates the application startup and shutdown sequence.
 * Manages service initialization order, graceful cleanup, and error recovery.
 *
 * This service is the SOLE OWNER of lifecycle transitions.
 * It calls initialize(), start(), stop(), and dispose() on managed services.
 * ServiceContainer is used only for resolution — it never triggers lifecycle methods.
 */

import type { ServiceContainer } from './service-container';
import type { LoggerService } from './logger.service';
import { ERROR_CODES, AppError } from '../../shared/constants/errors';
import { BaseService } from './base.service';

const SOURCE = 'LifecycleService';

/** Service initialization group — services are initialized in group order */
export type InitGroup = 'core' | 'infrastructure' | 'business' | 'presentation';

/** Registered initialization group */
interface InitEntry {
  name: string;
  group: InitGroup;
  dependsOn?: string[];
}

const GROUP_ORDER: InitGroup[] = ['core', 'infrastructure', 'business', 'presentation'];

/**
 * Lifecycle phase transitions managed by this service:
 *   created → initialized → started → stopped → disposed
 *
 * Each phase runs across all managed services in dependency order (or reverse for shutdown).
 */
export class ApplicationLifecycleService extends BaseService {
  private container: ServiceContainer;
  private logger: LoggerService;
  private entries: InitEntry[] = [];
  private started = false;

  constructor(container: ServiceContainer, logger: LoggerService) {
    super(SOURCE);
    this.container = container;
    this.logger = logger;
  }

  // ─── Registration ──────────────────────────────────────────────

  /**
   * Register a service for lifecycle-managed initialization.
   */
  register(name: string, group: InitGroup, dependsOn?: string[]): this {
    this.entries.push({ name, group, dependsOn });
    return this;
  }

  // ─── Startup ───────────────────────────────────────────────────

  /**
   * Run the full startup sequence:
   *   Phase 1: Resolve (instantiate) services in group order
   *   Phase 2: Initialize services in group order
   *   Phase 3: Start services in group order
   */
  async start(): Promise<void> {
    if (this.started) {
      throw new AppError(ERROR_CODES.LIFECYCLE_ALREADY_STARTED, 'Application already started');
    }

    this.logger.info(SOURCE, 'Starting application lifecycle.');
    const startTotal = performance.now();

    try {
      // Phase 1: Resolve (instantiate) all services in group order
      for (const group of GROUP_ORDER) {
        const groupEntries = this.entries.filter((e) => e.group === group);
        if (groupEntries.length === 0) continue;

        this.logger.info(SOURCE, `Resolving ${group} services (${groupEntries.length})`);
        const start = performance.now();

        for (const entry of groupEntries) {
          await this.resolveService(entry);
        }

        const elapsed = Math.round(performance.now() - start);
        this.logger.info(SOURCE, `${group} services resolved in ${elapsed}ms`);
      }

      // Phase 2: Initialize all services in group order
      for (const group of GROUP_ORDER) {
        const groupEntries = this.entries.filter((e) => e.group === group);
        if (groupEntries.length === 0) continue;

        this.logger.info(SOURCE, `Initializing ${group} services (${groupEntries.length})`);
        const start = performance.now();

        for (const entry of groupEntries) {
          await this.initializeService(entry);
        }

        const elapsed = Math.round(performance.now() - start);
        this.logger.info(SOURCE, `${group} services initialized in ${elapsed}ms`);
      }

      // Phase 3: Start all services in group order
      for (const group of GROUP_ORDER) {
        const groupEntries = this.entries.filter((e) => e.group === group);
        if (groupEntries.length === 0) continue;

        this.logger.info(SOURCE, `Starting ${group} services (${groupEntries.length})`);
        const start = performance.now();

        for (const entry of groupEntries) {
          await this.startService(entry);
        }

        const elapsed = Math.round(performance.now() - start);
        this.logger.info(SOURCE, `${group} services started in ${elapsed}ms`);
      }

      // Mark as started
      this.started = true;
      this.health = 'healthy';
      await super.start();

      const totalElapsed = Math.round(performance.now() - startTotal);
      this.logger.info(
        SOURCE,
        `Application started in ${totalElapsed}ms (${this.entries.length} services)`,
      );
    } catch (error) {
      this.health = 'unhealthy';
      this.logger.error(SOURCE, 'Application startup failed', error);
      throw new AppError(
        ERROR_CODES.LIFECYCLE_START_FAILED,
        `Application startup failed: ${(error as Error).message}`,
        error as Error,
      );
    }
  }

  // ─── Shutdown ──────────────────────────────────────────────────

  /**
   * Run the shutdown sequence:
   *   Stop managed services in reverse group order
   *   Dispose managed services in reverse group order
   */
  async stop(): Promise<void> {
    this.logger.info(SOURCE, 'Shutting down application...');

    try {
      const reversedGroups = [...GROUP_ORDER].reverse();

      // Phase 1: Stop services in reverse order
      for (const group of reversedGroups) {
        const groupEntries = this.entries.filter((e) => e.group === group).reverse();
        if (groupEntries.length === 0) continue;

        for (const entry of groupEntries) {
          await this.stopService(entry);
        }
      }

      // Phase 2: Dispose services in reverse order
      for (const group of reversedGroups) {
        const groupEntries = this.entries.filter((e) => e.group === group).reverse();
        if (groupEntries.length === 0) continue;

        for (const entry of groupEntries) {
          await this.disposeService(entry);
        }
      }

      this.started = false;
      this.health = 'unknown';
      this.logger.info(SOURCE, 'Application shut down successfully');
    } catch (error) {
      this.logger.error(SOURCE, 'Shutdown error', error);
    }
  }

  // ─── Queries ───────────────────────────────────────────────────

  /** Check if the lifecycle has completed startup */
  isStarted(): boolean {
    return this.started;
  }

  /** Get all registered lifecycle entries */
  getEntries(): InitEntry[] {
    return [...this.entries];
  }

  // ─── Private: Phase Methods ────────────────────────────────────

  /**
   * Phase 1: Resolve a service — creates the instance via the container.
   */
  private async resolveService(entry: InitEntry): Promise<void> {
    try {
      // Validate dependencies are registered
      if (entry.dependsOn) {
        for (const dep of entry.dependsOn) {
          if (!this.container.isRegistered(dep)) {
            throw new AppError(
              ERROR_CODES.DI_SERVICE_NOT_FOUND,
              `Service "${entry.name}" depends on "${dep}" which is not registered`,
            );
          }
        }
      }

      await this.container.resolve(entry.name);
      this.logger.debug(SOURCE, `Resolved: ${entry.name}`);
    } catch (error) {
      if (error instanceof AppError) throw error;
      throw new AppError(
        ERROR_CODES.DI_INITIALIZATION_FAILED,
        `Failed to resolve service "${entry.name}": ${(error as Error).message}`,
        error as Error,
      );
    }
  }

  /**
   * Phase 2: Initialize a service — calls initialize() if it implements the method.
   * Skips services that do not have initialize() (plain objects, registries).
   */
  private async initializeService(entry: InitEntry): Promise<void> {
    const service = this.container.get(entry.name);
    if (!service) {
      this.logger.debug(SOURCE, `Skipped initialize for ${entry.name} (not resolved)`);
      return;
    }

    if (typeof service !== 'object' || service === null) return;

    // Check if the service has an initialize() method
    if (!('initialize' in service) || typeof service.initialize !== 'function') {
      this.logger.debug(SOURCE, `Skipped initialize for ${entry.name} (no initialize method)`);
      return;
    }

    try {
      this.logger.info(SOURCE, `Initializing ${this.resolveName(entry.name)}`);
      await service.initialize();
      this.logger.debug(SOURCE, `Initialized: ${entry.name}`);
    } catch (error) {
      throw new AppError(
        ERROR_CODES.DI_INITIALIZATION_FAILED,
        `Failed to initialize service "${entry.name}": ${(error as Error).message}`,
        error as Error,
      );
    }
  }

  /**
   * Phase 3: Start a service — calls start() if it implements the method.
   * Skips services that do not have start() (plain objects, registries).
   */
  private async startService(entry: InitEntry): Promise<void> {
    const service = this.container.get(entry.name);
    if (!service) {
      this.logger.debug(SOURCE, `Skipped start for ${entry.name} (not resolved)`);
      return;
    }

    if (typeof service !== 'object' || service === null) return;

    if (!('start' in service) || typeof service.start !== 'function') {
      this.logger.debug(SOURCE, `Skipped start for ${entry.name} (no start method)`);
      return;
    }

    try {
      this.logger.info(SOURCE, `Starting ${this.resolveName(entry.name)}`);
      await service.start();
      this.logger.debug(SOURCE, `Started: ${entry.name}`);
    } catch (error) {
      throw new AppError(
        ERROR_CODES.LIFECYCLE_START_FAILED,
        `Failed to start service "${entry.name}": ${(error as Error).message}`,
        error as Error,
      );
    }
  }

  /**
   * Shutdown: Stop a service — calls stop() if it implements the method.
   */
  private async stopService(entry: InitEntry): Promise<void> {
    const service = this.container.get(entry.name);
    if (!service || typeof service !== 'object' || service === null) return;

    if (!('stop' in service) || typeof service.stop !== 'function') return;

    try {
      this.logger.info(SOURCE, `Stopping ${this.resolveName(entry.name)}`);
      await service.stop();
      this.logger.debug(SOURCE, `Stopped: ${entry.name}`);
    } catch (error) {
      this.logger.error(SOURCE, `Error stopping ${entry.name}`, error);
    }
  }

  /**
   * Shutdown: Dispose a service — calls dispose() if it implements the method.
   */
  private async disposeService(entry: InitEntry): Promise<void> {
    const service = this.container.get(entry.name);
    if (!service || typeof service !== 'object' || service === null) return;

    if (!('dispose' in service) || typeof service.dispose !== 'function') return;

    try {
      this.logger.info(SOURCE, `Disposing ${this.resolveName(entry.name)}`);
      await service.dispose();
      this.logger.debug(SOURCE, `Disposed: ${entry.name}`);
    } catch (error) {
      this.logger.error(SOURCE, `Error disposing ${entry.name}`, error);
    }
  }

  /**
   * Map container token to a human-readable service name for logs.
   */
  private resolveName(token: string): string {
    const NAMES: Record<string, string> = {
      logger: 'LoggerService',
      config: 'ConfigService',
      secret: 'SecretService',
      window: 'WindowService',
      diagnostics: 'DiagnosticsService',
      'provider-diagnostics': 'ProviderDiagnostics',
      'provider-metrics': 'ProviderMetricsService',
      'provider-manager': 'ProviderManager',
      'prompt-engine': 'PromptEngine',
      'transcription-manager': 'TranscriptionManager',
      'overlay-manager': 'OverlayManager',
      'app-status': 'ApplicationStatusService',
      'event-bridge': 'EventBridge',
      ipc: 'IpcService',
    };
    return NAMES[token] ?? token;
  }
}
