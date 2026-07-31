/**
 * Diagnostics Service.
 *
 * Provides health checks, service status, version information,
 * and runtime diagnostics for the entire application.
 */

import type { ServiceContainer } from './service-container';
import type { LoggerService } from './logger.service';
import type { HealthCheckResult, ServiceHealth } from '../../shared/types/service.types';
import { BaseService } from './base.service';
import { app } from 'electron';

const SOURCE = 'DiagnosticsService';

interface RuntimeInfo {
  uptimeMs: number;
  memoryUsageMB: number;
  electronVersion: string;
  nodeVersion: string;
  chromeVersion: string;
  platform: string;
  arch: string;
  isPackaged: boolean;
  appVersion: string;
}

interface DiagnosticsReport {
  timestamp: number;
  runtime: RuntimeInfo;
  services: HealthCheckResult[];
  events: {
    totalListeners: number;
    events: Array<{ event: string; listenerCount: number }>;
  };
}

export class DiagnosticsService extends BaseService {
  private container: ServiceContainer;
  private logger: LoggerService;
  private startTime: number;

  constructor(container: ServiceContainer, logger: LoggerService) {
    super(SOURCE);
    this.container = container;
    this.logger = logger;
    this.startTime = Date.now();
  }

  // ─── Public API ────────────────────────────────────────────────

  /**
   * Run health checks on all registered services.
   */
  async runHealthChecks(): Promise<HealthCheckResult[]> {
    const results: HealthCheckResult[] = [];
    const services = this.container.getActiveServices();

    for (const name of services) {
      try {
        const service = this.container.get(name);
        if (service && typeof service === 'object' && 'healthCheck' in service) {
          const result = await (
            service as { healthCheck: () => Promise<HealthCheckResult> }
          ).healthCheck();
          results.push(result);
        } else {
          // Plain registry — no lifecycle, report as healthy since it exists
          results.push({
            service: name,
            health: 'healthy',
            phase: 'started',
            timestamp: Date.now(),
          });
        }
      } catch (error) {
        results.push({
          service: name,
          health: 'unhealthy',
          phase: 'started',
          message: (error as Error).message,
          timestamp: Date.now(),
        });
      }
    }

    this.logger.debug(SOURCE, `Health check completed for ${results.length} services`);
    return results;
  }

  /**
   * Get runtime information.
   */
  getRuntimeInfo(): RuntimeInfo {
    return {
      uptimeMs: Date.now() - this.startTime,
      memoryUsageMB: Math.round((process.memoryUsage().heapUsed / 1024 / 1024) * 100) / 100,
      electronVersion: process.versions.electron,
      nodeVersion: process.versions.node,
      chromeVersion: process.versions.chrome,
      platform: process.platform,
      arch: process.arch,
      isPackaged: app.isPackaged,
      appVersion: app.getVersion(),
    };
  }

  /**
   * Get the overall application health based on all service checks.
   */
  async getOverallHealth(): Promise<ServiceHealth> {
    const checks = await this.runHealthChecks();
    if (checks.some((c) => c.health === 'unhealthy')) return 'unhealthy';
    if (checks.some((c) => c.health === 'degraded')) return 'degraded';
    if (checks.every((c) => c.health === 'healthy')) return 'healthy';
    return 'unknown';
  }

  /**
   * Generate a full diagnostics report.
   */
  async generateReport(diagnostics: {
    getDiagnostics?: () => {
      totalListeners: number;
      events: Array<{ event: string; listenerCount: number }>;
    };
  }): Promise<DiagnosticsReport> {
    const services = await this.runHealthChecks();
    const eventInfo = diagnostics?.getDiagnostics?.() ?? { totalListeners: 0, events: [] };

    return {
      timestamp: Date.now(),
      runtime: this.getRuntimeInfo(),
      services,
      events: eventInfo,
    };
  }

  /**
   * Get app version.
   */
  getAppVersion(): string {
    try {
      return app.getVersion();
    } catch {
      return '0.0.0';
    }
  }
}
