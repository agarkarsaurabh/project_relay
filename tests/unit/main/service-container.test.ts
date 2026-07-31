/**
 * ServiceContainer unit tests.
 *
 * Tests DI registration, resolution, and circular detection.
 * The container is a REGISTRY AND RESOLVER only.
 * Lifecycle transitions are tested in lifecycle.service.test.ts.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ServiceContainer } from '../../../src/main/services/service-container';
import { ContainerError } from '../../../src/shared/constants/errors';

// Mock electron before importing anything that uses it
vi.mock('electron', () => ({
  app: {
    getPath: vi.fn(() => '/tmp/test-userdata'),
    getName: vi.fn(() => 'test-app'),
    getVersion: vi.fn(() => '0.0.0-test'),
    isPackaged: false,
  },
  safeStorage: {
    isEncryptionAvailable: vi.fn(() => true),
    encryptString: vi.fn((s: string) => Buffer.from(s)),
    decryptString: vi.fn((b: Buffer) => b.toString()),
  },
  BrowserWindow: vi.fn(),
  screen: {
    getPrimaryDisplay: vi.fn(() => ({ workAreaSize: { width: 1920, height: 1080 } })),
  },
}));

describe('ServiceContainer', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should register and resolve a service', async () => {
    const container = new ServiceContainer();
    container.register('logger', async () => ({ name: 'logger' }));

    expect(container.isRegistered('logger')).toBe(true);

    const service = await container.resolve<{ name: string }>('logger');
    expect(service.name).toBe('logger');
  });

  it('should return same instance on second resolve (singleton)', async () => {
    const container = new ServiceContainer();
    container.register('logger', async () => ({ name: 'logger' }));

    const first = await container.resolve('logger');
    const second = await container.resolve('logger');
    expect(first).toBe(second);
  });

  it('should throw ContainerError for unknown service', async () => {
    const container = new ServiceContainer();
    await expect(container.resolve('unknown')).rejects.toThrow(ContainerError);
  });

  it('should detect circular dependencies', async () => {
    const container = new ServiceContainer();
    container.register('a', async () => {
      await container.resolve('b');
      return { name: 'a' };
    });
    container.register('b', async () => {
      await container.resolve('a');
      return { name: 'b' };
    });

    await expect(container.resolve('a')).rejects.toThrow(ContainerError);
  });

  it('should return false for isRegistered() on unregistered service', () => {
    const container = new ServiceContainer();
    expect(container.isRegistered('unknown')).toBe(false);
  });

  it('should report registered services', async () => {
    const container = new ServiceContainer();
    container.register('logger', async () => ({ name: 'logger' }));
    container.register('config', async () => ({ name: 'config' }));

    const services = container.getRegisteredServices();
    expect(services).toContain('logger');
    expect(services).toContain('config');
    expect(services.length).toBe(2);
  });

  it('should report active services after resolution', async () => {
    const container = new ServiceContainer();
    container.register('logger', async () => ({ name: 'logger' }));

    expect(container.getActiveServices()).toHaveLength(0);

    await container.resolve('logger');
    expect(container.getActiveServices()).toContain('logger');
  });

  it('should silently ignore re-registrations', async () => {
    const container = new ServiceContainer();
    container.register('logger', async () => ({ name: 'first' }));
    container.register('logger', async () => ({ name: 'second' }));

    const service = await container.resolve<{ name: string }>('logger');
    expect(service.name).toBe('first');
  });

  it('should resolve dependencies within factories', async () => {
    const container = new ServiceContainer();
    container.register('logger', async () => ({ name: 'logger' }));
    container.register('config', async () => {
      const logger = await container.resolve<{ name: string }>('logger');
      return { name: 'config', logger: logger.name };
    });

    const config = await container.resolve<{ name: string; logger: string }>('config');
    expect(config.logger).toBe('logger');
  });

  it('should get() return undefined for unresolved service', () => {
    const container = new ServiceContainer();
    expect(container.get('unknown')).toBeUndefined();
  });

  it('should get() return instance after resolve()', async () => {
    const container = new ServiceContainer();
    container.register('logger', async () => ({ name: 'logger' }));

    expect(container.get('logger')).toBeUndefined();

    await container.resolve('logger');
    expect(container.get('logger')).toBeDefined();
  });

  it('should get() return same instance as resolve()', async () => {
    const container = new ServiceContainer();
    container.register('logger', async () => ({ name: 'logger' }));

    await container.resolve('logger');
    const fromGet = container.get('logger');
    const fromResolve = await container.resolve('logger');
    expect(fromGet).toBe(fromResolve);
  });
});
