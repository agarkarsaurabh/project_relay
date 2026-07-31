/**
 * AppError unit tests.
 */

import { describe, it, expect } from 'vitest';
import { AppError, ERROR_CODES } from '../../../src/shared/constants/errors';

describe('AppError', () => {
  it('should create error with code and message', () => {
    const error = new AppError(ERROR_CODES.CONFIG_NOT_FOUND, 'Config file not found');

    expect(error.code).toBe('CONFIG_NOT_FOUND');
    expect(error.message).toBe('Config file not found');
    expect(error.name).toBe('AppError');
  });

  it('should support cause chain', () => {
    const cause = new Error('Root cause');
    const error = new AppError(ERROR_CODES.CONFIG_INVALID, 'Invalid config', cause);

    expect(error.cause).toBe(cause);
  });

  it('should preserve stack trace', () => {
    const error = new AppError(ERROR_CODES.UNKNOWN_ERROR, 'Something went wrong');

    expect(error.stack).toBeDefined();
  });
});
