/**
 * Error codes, hierarchy, and recovery strategy definitions.
 *
 * Centralized error framework for the entire application.
 */

import type { ErrorSeverity, RecoveryStrategy } from '../types/service.types';

// ─── Error Codes ─────────────────────────────────────────────────

export const ERROR_CODES = {
  // Config
  CONFIG_NOT_FOUND: 'CONFIG_NOT_FOUND',
  CONFIG_INVALID: 'CONFIG_INVALID',
  CONFIG_MIGRATION_FAILED: 'CONFIG_MIGRATION_FAILED',
  CONFIG_WRITE_FAILED: 'CONFIG_WRITE_FAILED',
  CONFIG_IMPORT_FAILED: 'CONFIG_IMPORT_FAILED',
  CONFIG_EXPORT_FAILED: 'CONFIG_EXPORT_FAILED',

  // Provider
  PROVIDER_NOT_CONFIGURED: 'PROVIDER_NOT_CONFIGURED',
  PROVIDER_CONNECTION_FAILED: 'PROVIDER_CONNECTION_FAILED',
  PROVIDER_REQUEST_FAILED: 'PROVIDER_REQUEST_FAILED',
  PROVIDER_API_KEY_MISSING: 'PROVIDER_API_KEY_MISSING',
  PROVIDER_MODEL_NOT_FOUND: 'PROVIDER_MODEL_NOT_FOUND',
  PROVIDER_RATE_LIMITED: 'PROVIDER_RATE_LIMITED',
  PROVIDER_AUTH_FAILED: 'PROVIDER_AUTH_FAILED',
  PROVIDER_TIMEOUT: 'PROVIDER_TIMEOUT',
  PROVIDER_NOT_FOUND: 'PROVIDER_NOT_FOUND',
  PROVIDER_ALREADY_REGISTERED: 'PROVIDER_ALREADY_REGISTERED',
  PROVIDER_STREAM_FAILED: 'PROVIDER_STREAM_FAILED',
  PROVIDER_CANCEL_FAILED: 'PROVIDER_CANCEL_FAILED',
  PROVIDER_ERROR: 'PROVIDER_ERROR',

  // Session
  SESSION_NOT_ACTIVE: 'SESSION_NOT_ACTIVE',
  SESSION_ALREADY_ACTIVE: 'SESSION_ALREADY_ACTIVE',
  SESSION_START_FAILED: 'SESSION_START_FAILED',
  SESSION_STOP_FAILED: 'SESSION_STOP_FAILED',

  // Audio
  AUDIO_DEVICE_NOT_FOUND: 'AUDIO_DEVICE_NOT_FOUND',
  AUDIO_CAPTURE_FAILED: 'AUDIO_CAPTURE_FAILED',
  TRANSCRIPTION_FAILED: 'TRANSCRIPTION_FAILED',
  TRANSCRIPTION_SIDECAR_CRASHED: 'TRANSCRIPTION_SIDECAR_CRASHED',

  // Screenshot
  SCREENSHOT_CAPTURE_FAILED: 'SCREENSHOT_CAPTURE_FAILED',
  SCREENSHOT_TOO_LARGE: 'SCREENSHOT_TOO_LARGE',
  SCREENSHOT_INVALID_FORMAT: 'SCREENSHOT_INVALID_FORMAT',

  // IPC
  IPC_INVALID_CHANNEL: 'IPC_INVALID_CHANNEL',
  IPC_INVALID_PAYLOAD: 'IPC_INVALID_PAYLOAD',
  IPC_HANDLER_FAILED: 'IPC_HANDLER_FAILED',
  IPC_TIMEOUT: 'IPC_TIMEOUT',

  // Secret
  SECRET_STORE_FAILED: 'SECRET_STORE_FAILED',
  SECRET_RETRIEVE_FAILED: 'SECRET_RETRIEVE_FAILED',
  SECRET_DELETE_FAILED: 'SECRET_DELETE_FAILED',
  SECRET_VALIDATION_FAILED: 'SECRET_VALIDATION_FAILED',

  // Hotkey
  HOTKEY_REGISTRATION_FAILED: 'HOTKEY_REGISTRATION_FAILED',
  HOTKEY_CONFLICT: 'HOTKEY_CONFLICT',

  // Window
  WINDOW_CREATION_FAILED: 'WINDOW_CREATION_FAILED',
  WINDOW_DESTROY_FAILED: 'WINDOW_DESTROY_FAILED',
  OVERLAY_LOAD_FAILED: 'OVERLAY_LOAD_FAILED',

  // DI Container
  DI_SERVICE_NOT_FOUND: 'DI_SERVICE_NOT_FOUND',
  DI_SERVICE_ALREADY_REGISTERED: 'DI_SERVICE_ALREADY_REGISTERED',
  DI_CIRCULAR_DEPENDENCY: 'DI_CIRCULAR_DEPENDENCY',
  DI_INITIALIZATION_FAILED: 'DI_INITIALIZATION_FAILED',

  // Lifecycle
  LIFECYCLE_INIT_FAILED: 'LIFECYCLE_INIT_FAILED',
  LIFECYCLE_START_FAILED: 'LIFECYCLE_START_FAILED',
  LIFECYCLE_STOP_FAILED: 'LIFECYCLE_STOP_FAILED',
  LIFECYCLE_ALREADY_STARTED: 'LIFECYCLE_ALREADY_STARTED',
  LIFECYCLE_NOT_STARTED: 'LIFECYCLE_NOT_STARTED',

  // Diagnostics
  DIAGNOSTICS_HEALTH_CHECK_FAILED: 'DIAGNOSTICS_HEALTH_CHECK_FAILED',

  // General
  UNKNOWN_ERROR: 'UNKNOWN_ERROR',
  NOT_IMPLEMENTED: 'NOT_IMPLEMENTED',
} as const;

export type ErrorCode = keyof typeof ERROR_CODES;

// ─── Error Metadata ──────────────────────────────────────────────

/** Per-code metadata lookup */
export const ERROR_METADATA: Record<
  ErrorCode,
  { severity: ErrorSeverity; recovery: RecoveryStrategy; userMessage: string }
> = {
  // Config
  CONFIG_NOT_FOUND: {
    severity: 'warning',
    recovery: 'ignore',
    userMessage: 'Configuration file not found. Using defaults.',
  },
  CONFIG_INVALID: {
    severity: 'error',
    recovery: 'manual',
    userMessage: 'Configuration file is invalid. Please check your settings.',
  },
  CONFIG_MIGRATION_FAILED: {
    severity: 'error',
    recovery: 'manual',
    userMessage: 'Failed to migrate configuration. Please reinstall.',
  },
  CONFIG_WRITE_FAILED: {
    severity: 'error',
    recovery: 'retry',
    userMessage: 'Failed to save configuration. Retrying.',
  },
  CONFIG_IMPORT_FAILED: {
    severity: 'error',
    recovery: 'manual',
    userMessage: 'Failed to import configuration. Check the file format.',
  },
  CONFIG_EXPORT_FAILED: {
    severity: 'error',
    recovery: 'retry',
    userMessage: 'Failed to export configuration. Retrying.',
  },

  // Provider
  PROVIDER_NOT_CONFIGURED: {
    severity: 'warning',
    recovery: 'manual',
    userMessage: 'Provider is not configured. Open Settings to set up a provider.',
  },
  PROVIDER_CONNECTION_FAILED: {
    severity: 'error',
    recovery: 'retry',
    userMessage: 'Failed to connect to provider. Check your endpoint and API key.',
  },
  PROVIDER_REQUEST_FAILED: {
    severity: 'error',
    recovery: 'retry',
    userMessage: 'Provider request failed. Retrying.',
  },
  PROVIDER_API_KEY_MISSING: {
    severity: 'error',
    recovery: 'manual',
    userMessage: 'API key is missing. Configure it in Settings.',
  },
  PROVIDER_MODEL_NOT_FOUND: {
    severity: 'warning',
    recovery: 'manual',
    userMessage: 'Model not found. Check your provider configuration.',
  },
  PROVIDER_RATE_LIMITED: {
    severity: 'warning',
    recovery: 'retry',
    userMessage: 'Rate limited by provider. Retrying...',
  },
  PROVIDER_AUTH_FAILED: {
    severity: 'error',
    recovery: 'manual',
    userMessage: 'Authentication failed. Check your API key.',
  },
  PROVIDER_TIMEOUT: {
    severity: 'warning',
    recovery: 'retry',
    userMessage: 'Request timed out. Retrying...',
  },
  PROVIDER_NOT_FOUND: { severity: 'error', recovery: 'manual', userMessage: 'Provider not found.' },
  PROVIDER_ALREADY_REGISTERED: {
    severity: 'error',
    recovery: 'ignore',
    userMessage: 'Provider already registered.',
  },
  PROVIDER_STREAM_FAILED: {
    severity: 'error',
    recovery: 'retry',
    userMessage: 'Streaming response failed. Retrying...',
  },
  PROVIDER_CANCEL_FAILED: {
    severity: 'warning',
    recovery: 'ignore',
    userMessage: 'Failed to cancel request.',
  },
  PROVIDER_ERROR: { severity: 'error', recovery: 'retry', userMessage: 'Provider error occurred.' },

  // Session
  SESSION_NOT_ACTIVE: { severity: 'info', recovery: 'ignore', userMessage: 'No active session.' },
  SESSION_ALREADY_ACTIVE: {
    severity: 'info',
    recovery: 'ignore',
    userMessage: 'A session is already active.',
  },
  SESSION_START_FAILED: {
    severity: 'error',
    recovery: 'retry',
    userMessage: 'Failed to start session. Retrying.',
  },
  SESSION_STOP_FAILED: {
    severity: 'warning',
    recovery: 'retry',
    userMessage: 'Failed to stop session.',
  },

  // Audio
  AUDIO_DEVICE_NOT_FOUND: {
    severity: 'error',
    recovery: 'manual',
    userMessage: 'Audio device not found. Check your microphone.',
  },
  AUDIO_CAPTURE_FAILED: {
    severity: 'error',
    recovery: 'retry',
    userMessage: 'Audio capture failed. Retrying.',
  },
  TRANSCRIPTION_FAILED: {
    severity: 'error',
    recovery: 'retry',
    userMessage: 'Transcription failed. Retrying.',
  },
  TRANSCRIPTION_SIDECAR_CRASHED: {
    severity: 'critical',
    recovery: 'reset',
    userMessage: 'Transcription engine crashed. Restarting.',
  },

  // Screenshot
  SCREENSHOT_CAPTURE_FAILED: {
    severity: 'error',
    recovery: 'retry',
    userMessage: 'Screenshot capture failed. Try again.',
  },
  SCREENSHOT_TOO_LARGE: {
    severity: 'warning',
    recovery: 'ignore',
    userMessage: 'Screenshot is too large. Resize and try again.',
  },
  SCREENSHOT_INVALID_FORMAT: {
    severity: 'warning',
    recovery: 'ignore',
    userMessage: 'Invalid screenshot format.',
  },

  // IPC
  IPC_INVALID_CHANNEL: {
    severity: 'error',
    recovery: 'ignore',
    userMessage: 'Internal communication error.',
  },
  IPC_INVALID_PAYLOAD: {
    severity: 'error',
    recovery: 'ignore',
    userMessage: 'Internal communication error.',
  },
  IPC_HANDLER_FAILED: {
    severity: 'error',
    recovery: 'ignore',
    userMessage: 'Internal communication error.',
  },
  IPC_TIMEOUT: {
    severity: 'error',
    recovery: 'retry',
    userMessage: 'Request timed out. Retrying.',
  },

  // Secret
  SECRET_STORE_FAILED: {
    severity: 'error',
    recovery: 'retry',
    userMessage: 'Failed to store API key. Retrying.',
  },
  SECRET_RETRIEVE_FAILED: {
    severity: 'error',
    recovery: 'retry',
    userMessage: 'Failed to retrieve API key.',
  },
  SECRET_DELETE_FAILED: {
    severity: 'warning',
    recovery: 'retry',
    userMessage: 'Failed to delete API key.',
  },
  SECRET_VALIDATION_FAILED: {
    severity: 'warning',
    recovery: 'manual',
    userMessage: 'API key validation failed. Check the key format.',
  },

  // Hotkey
  HOTKEY_REGISTRATION_FAILED: {
    severity: 'error',
    recovery: 'retry',
    userMessage: 'Failed to register hotkey.',
  },
  HOTKEY_CONFLICT: {
    severity: 'warning',
    recovery: 'manual',
    userMessage: 'Hotkey conflicts with another application.',
  },

  // Window
  WINDOW_CREATION_FAILED: {
    severity: 'critical',
    recovery: 'retry',
    userMessage: 'Failed to create window. Retrying.',
  },
  WINDOW_DESTROY_FAILED: {
    severity: 'warning',
    recovery: 'ignore',
    userMessage: 'Failed to destroy window.',
  },
  OVERLAY_LOAD_FAILED: {
    severity: 'error',
    recovery: 'retry',
    userMessage: 'Failed to load overlay.',
  },

  // DI Container
  DI_SERVICE_NOT_FOUND: {
    severity: 'critical',
    recovery: 'shutdown',
    userMessage: 'Required service not found.',
  },
  DI_SERVICE_ALREADY_REGISTERED: {
    severity: 'warning',
    recovery: 'ignore',
    userMessage: 'Service already registered. Overwriting.',
  },
  DI_CIRCULAR_DEPENDENCY: {
    severity: 'critical',
    recovery: 'shutdown',
    userMessage: 'Circular dependency detected.',
  },
  DI_INITIALIZATION_FAILED: {
    severity: 'critical',
    recovery: 'shutdown',
    userMessage: 'Failed to initialize service.',
  },

  // Lifecycle
  LIFECYCLE_INIT_FAILED: {
    severity: 'critical',
    recovery: 'shutdown',
    userMessage: 'Application initialization failed.',
  },
  LIFECYCLE_START_FAILED: {
    severity: 'critical',
    recovery: 'shutdown',
    userMessage: 'Application start failed.',
  },
  LIFECYCLE_STOP_FAILED: {
    severity: 'warning',
    recovery: 'ignore',
    userMessage: 'Application stop failed.',
  },
  LIFECYCLE_ALREADY_STARTED: { severity: 'info', recovery: 'ignore', userMessage: '' },
  LIFECYCLE_NOT_STARTED: { severity: 'info', recovery: 'ignore', userMessage: '' },

  // Diagnostics
  DIAGNOSTICS_HEALTH_CHECK_FAILED: {
    severity: 'warning',
    recovery: 'ignore',
    userMessage: 'Health check failed.',
  },

  // General
  UNKNOWN_ERROR: {
    severity: 'error',
    recovery: 'manual',
    userMessage: 'An unexpected error occurred.',
  },
  NOT_IMPLEMENTED: {
    severity: 'info',
    recovery: 'ignore',
    userMessage: 'This feature is not yet implemented.',
  },
};

// ─── AppError Hierarchy ──────────────────────────────────────────

/** Base application error */
export class AppError extends Error {
  public readonly severity: ErrorSeverity;
  public readonly recovery: RecoveryStrategy;
  public readonly userMessage: string;

  constructor(
    public readonly code: ErrorCode,
    message: string,
    public readonly cause?: Error,
  ) {
    super(message);
    this.name = 'AppError';

    const meta = ERROR_METADATA[code];
    this.severity = meta?.severity ?? 'error';
    this.recovery = meta?.recovery ?? 'ignore';
    this.userMessage = meta?.userMessage ?? 'An unexpected error occurred.';
  }

  /** Check if this error is retryable */
  get retryable(): boolean {
    return this.recovery === 'retry';
  }

  /** Create a safe user-facing message */
  toUserMessage(): string {
    return this.userMessage || this.message;
  }
}

/** Critical error — requires shutdown or restart */
export class CriticalError extends AppError {
  constructor(code: ErrorCode, message: string, cause?: Error) {
    super(code, message, cause);
    this.name = 'CriticalError';
  }
}

/** Configuration-specific error */
export class ConfigurationError extends AppError {
  constructor(code: ErrorCode, message: string, cause?: Error) {
    super(code, message, cause);
    this.name = 'ConfigurationError';
  }
}

/** Provider-specific error */
export class ProviderError extends AppError {
  constructor(
    code: ErrorCode,
    message: string,
    public readonly providerName?: string,
    cause?: Error,
  ) {
    super(code, message, cause);
    this.name = 'ProviderError';
  }
}

/** DI container-specific error */
export class ContainerError extends AppError {
  constructor(
    code: ErrorCode,
    message: string,
    public readonly serviceName?: string,
    cause?: Error,
  ) {
    super(code, message, cause);
    this.name = 'ContainerError';
  }
}

/** IPC-specific error */
export class IpcError extends AppError {
  constructor(
    code: ErrorCode,
    message: string,
    public readonly channel?: string,
    cause?: Error,
  ) {
    super(code, message, cause);
    this.name = 'IpcError';
  }
}

// ─── Global Error Handler ───────────────────────────────────────

type ErrorListener = (error: AppError) => void;

const globalErrorListeners: Set<ErrorListener> = new Set();

/** Register a global error listener */
export function onAppError(listener: ErrorListener): () => void {
  globalErrorListeners.add(listener);
  return () => {
    globalErrorListeners.delete(listener);
  };
}

/** Report an error to all global listeners */
export function reportError(error: AppError): void {
  for (const listener of globalErrorListeners) {
    try {
      listener(error);
    } catch {
      // Never throw from error handler
    }
  }
}
