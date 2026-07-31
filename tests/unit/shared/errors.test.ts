/**
 * AppError hierarchy and error framework tests.
 */

import { describe, it, expect, vi } from 'vitest';
import {
  AppError,
  CriticalError,
  ProviderError,
  ContainerError,
  IpcError,
  ERROR_CODES,
  ERROR_METADATA,
  onAppError,
  reportError,
} from '../../../src/shared/constants/errors';

describe('AppError', () => {
  it('should create error with code, message, and metadata', () => {
    const error = new AppError(ERROR_CODES.CONFIG_NOT_FOUND, 'Not found');

    expect(error.code).toBe('CONFIG_NOT_FOUND');
    expect(error.message).toBe('Not found');
    expect(error.name).toBe('AppError');
    expect(error.severity).toBe('warning');
    expect(error.recovery).toBe('ignore');
    expect(error.userMessage).toBe('Configuration file not found. Using defaults.');
  });

  it('should support cause chain', () => {
    const cause = new Error('Root cause');
    const error = new AppError(ERROR_CODES.CONFIG_INVALID, 'Bad config', cause);
    expect(error.cause).toBe(cause);
  });

  it('should be retryable when recovery is retry', () => {
    const error = new AppError(ERROR_CODES.CONFIG_WRITE_FAILED, 'Write failed');
    expect(error.retryable).toBe(true);
  });

  it('should not be retryable when recovery is manual', () => {
    const error = new AppError(ERROR_CODES.CONFIG_INVALID, 'Invalid');
    expect(error.retryable).toBe(false);
  });

  it('should return user-safe message', () => {
    const error = new AppError(ERROR_CODES.UNKNOWN_ERROR, 'Internal details');
    expect(error.toUserMessage()).toBe('An unexpected error occurred.');
  });
});

describe('AppError subclasses', () => {
  it('CriticalError should have correct name', () => {
    const error = new CriticalError(ERROR_CODES.DI_CIRCULAR_DEPENDENCY, 'Circular dep');
    expect(error.name).toBe('CriticalError');
    expect(error.severity).toBe('critical');
  });

  it('ProviderError should include provider name', () => {
    const error = new ProviderError(
      ERROR_CODES.PROVIDER_CONNECTION_FAILED,
      'Conn failed',
      'openai',
    );
    expect(error.providerName).toBe('openai');
    expect(error.name).toBe('ProviderError');
  });

  it('ContainerError should include service name', () => {
    const error = new ContainerError(ERROR_CODES.DI_SERVICE_NOT_FOUND, 'Not found', 'MyService');
    expect(error.serviceName).toBe('MyService');
    expect(error.name).toBe('ContainerError');
  });

  it('IpcError should include channel', () => {
    const error = new IpcError(ERROR_CODES.IPC_HANDLER_FAILED, 'Handler failed', 'config:get');
    expect(error.channel).toBe('config:get');
    expect(error.name).toBe('IpcError');
  });
});

describe('ERROR_METADATA', () => {
  it('should have metadata for every error code', () => {
    const codes = Object.keys(ERROR_CODES);
    for (const code of codes) {
      const meta = ERROR_METADATA[code as keyof typeof ERROR_METADATA];
      expect(meta).toBeDefined();
      expect(meta.severity).toBeDefined();
      expect(meta.recovery).toBeDefined();
    }
  });
});

describe('Global error handler', () => {
  it('should notify listeners on reportError', () => {
    const listener = vi.fn();
    const unsubscribe = onAppError(listener);
    const error = new AppError(ERROR_CODES.UNKNOWN_ERROR, 'Test error');

    reportError(error);

    expect(listener).toHaveBeenCalledWith(error);
    unsubscribe();
  });

  it('should not notify after unsubscribe', () => {
    const listener = vi.fn();
    const unsubscribe = onAppError(listener);
    unsubscribe();

    reportError(new AppError(ERROR_CODES.UNKNOWN_ERROR, 'Test'));
    expect(listener).not.toHaveBeenCalled();
  });
});
