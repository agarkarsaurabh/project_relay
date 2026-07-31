/**
 * Provider Error Translator.
 *
 * Translates provider-specific errors into AppError instances.
 * Providers never throw AppError directly — they throw their own errors.
 * ProviderManager uses this translator to convert them.
 */

import { AppError, ERROR_CODES } from '../../shared/constants/errors';

/**
 * Known HTTP status codes that map to specific error behaviors.
 */
const HTTP_STATUS_MAP: Record<number, { code: string; retryable: boolean }> = {
  400: { code: ERROR_CODES.PROVIDER_REQUEST_FAILED, retryable: false },
  401: { code: ERROR_CODES.PROVIDER_AUTH_FAILED, retryable: false },
  403: { code: ERROR_CODES.PROVIDER_AUTH_FAILED, retryable: false },
  404: { code: ERROR_CODES.PROVIDER_MODEL_NOT_FOUND, retryable: false },
  408: { code: ERROR_CODES.PROVIDER_TIMEOUT, retryable: true },
  429: { code: ERROR_CODES.PROVIDER_RATE_LIMITED, retryable: true },
  500: { code: ERROR_CODES.PROVIDER_CONNECTION_FAILED, retryable: true },
  502: { code: ERROR_CODES.PROVIDER_CONNECTION_FAILED, retryable: true },
  503: { code: ERROR_CODES.PROVIDER_CONNECTION_FAILED, retryable: true },
  504: { code: ERROR_CODES.PROVIDER_TIMEOUT, retryable: true },
};

/**
 * Translate a provider error into an AppError.
 *
 * Handles:
 * - HTTP response errors (status codes)
 * - Network errors (fetch failures)
 * - Timeout errors
 * - Provider-specific errors (OpenAI, Gemini, etc.)
 * - Generic errors
 */
export function translateProviderError(
  error: unknown,
  providerName: string,
  _requestId?: string,
): AppError {
  // Already an AppError — pass through
  if (error instanceof AppError) {
    return error;
  }

  const message = error instanceof Error ? error.message : String(error);
  const cause = error instanceof Error ? error : undefined;

  // HTTP response error
  if (isHttpError(error)) {
    const status = error.status;
    const mapping = HTTP_STATUS_MAP[status];

    if (mapping) {
      return new AppError(
        mapping.code as keyof typeof ERROR_CODES,
        `[${providerName}] HTTP ${status}: ${message}`,
        cause,
      );
    }

    // Unknown HTTP status
    return new AppError(
      ERROR_CODES.PROVIDER_REQUEST_FAILED,
      `[${providerName}] HTTP ${status}: ${message}`,
      cause,
    );
  }

  // Timeout error
  if (isTimeoutError(error)) {
    return new AppError(
      ERROR_CODES.PROVIDER_TIMEOUT,
      `[${providerName}] Request timed out: ${message}`,
      cause,
    );
  }

  // Network/fetch error
  if (isNetworkError(error)) {
    return new AppError(
      ERROR_CODES.PROVIDER_CONNECTION_FAILED,
      `[${providerName}] Network error: ${message}`,
      cause,
    );
  }

  // Abort error (request cancelled)
  if (isAbortError(error)) {
    return new AppError(
      ERROR_CODES.PROVIDER_CANCEL_FAILED,
      `[${providerName}] Request cancelled`,
      cause,
    );
  }

  // Generic error
  return new AppError(ERROR_CODES.PROVIDER_REQUEST_FAILED, `[${providerName}] ${message}`, cause);
}

/**
 * Check if an error is retryable based on its type and metadata.
 */
export function isRetryableError(error: unknown): boolean {
  if (error instanceof AppError) {
    return error.retryable;
  }

  // Network errors are retryable
  if (isNetworkError(error)) return true;

  // Timeout errors are retryable
  if (isTimeoutError(error)) return true;

  // Abort errors are not retryable (intentional cancellation)
  if (isAbortError(error)) return false;

  // HTTP errors — check status
  if (isHttpError(error)) {
    const mapping = HTTP_STATUS_MAP[error.status];
    return mapping?.retryable ?? false;
  }

  return false;
}

// ─── Error Type Guards ─────────────────────────────────────────

interface HttpError extends Error {
  status: number;
  statusText?: string;
  response?: { status: number; body?: string };
}

interface TimeoutError extends Error {
  code?: string;
  name: 'TimeoutError';
}

interface NetworkError extends Error {
  code?: string;
  cause?: Error;
}

interface AbortError extends Error {
  name: 'AbortError';
}

function isHttpError(error: unknown): error is HttpError {
  return (
    error !== null &&
    typeof error === 'object' &&
    'status' in error &&
    typeof (error as HttpError).status === 'number'
  );
}

function isTimeoutError(error: unknown): error is TimeoutError {
  return (
    error instanceof Error &&
    (error.name === 'TimeoutError' ||
      (error as TimeoutError).code === 'ETIMEDOUT' ||
      (error as TimeoutError).code === 'ESOCKETTIMEDOUT' ||
      error.message.toLowerCase().includes('timeout'))
  );
}

function isNetworkError(error: unknown): error is NetworkError {
  return (
    error instanceof Error &&
    ((error as NetworkError).code === 'ECONNREFUSED' ||
      (error as NetworkError).code === 'ENOTFOUND' ||
      (error as NetworkError).code === 'ECONNRESET' ||
      (error as NetworkError).code === 'ENETUNREACH' ||
      error.message.toLowerCase().includes('network') ||
      error.message.toLowerCase().includes('fetch failed'))
  );
}

function isAbortError(error: unknown): error is AbortError {
  return error instanceof Error && error.name === 'AbortError';
}
