/**
 * Default configuration values.
 *
 * Used when no config.json exists (first launch) or when a field is missing.
 */

import type { AppConfig } from '../types/config.types';

export const DEFAULT_CONFIG: AppConfig = {
  version: 1,

  general: {
    theme: 'dark',
    startMinimized: false,
    launchAtStartup: false,
    developerMode: false,
  },

  providers: [
    {
      name: 'openai-compatible',
      endpoint: '', // Set by user in Settings
      model: 'gpt-4o',
      apiKeyRef: 'provider:openai-compatible:apiKey',
      enabled: false,
    },
    {
      name: 'gemini',
      endpoint: '', // Set by user in Settings
      model: 'gemini-2.0-flash',
      apiKeyRef: 'provider:gemini:apiKey',
      enabled: false,
    },
    {
      name: 'omniroute',
      endpoint: '', // Set by user in Settings
      model: 'auto',
      apiKeyRef: 'provider:omniroute:apiKey',
      enabled: false,
    },
  ],

  audio: {
    source: 'microphone',
    transcriptionModel: 'base',
    language: 'en',
    silenceThreshold: 1500,
    vadEnabled: true,
  },

  overlay: {
    opacity: 0.92,
    fontSize: 14,
    fontFamily: 'Segoe UI',
    position: { x: 50, y: 50 },
    size: { width: 420, height: 320 },
    theme: 'dark',
    clickThrough: false,
    alwaysOnTop: true,
  },

  hotkeys: {
    toggleOverlay: 'Ctrl+\\',
    startSession: 'Ctrl+Shift+S',
    stopSession: 'Ctrl+Shift+E',
    captureScreenshot: 'Ctrl+S',
    pushToTalk: 'Ctrl+Space',
  },

  prompt: {
    role: 'interview',
    domain: 'data-engineering',
    specializations: ['azure', 'databricks'],
  },

  sendMode: 'auto',
  detectionMode: 'manual',
};

/** Application paths */
export const APP_PATHS = {
  CONFIG_DIR: 'ProjectRelay',
  CONFIG_FILE: 'config.json',
  SESSIONS_DIR: 'sessions',
  TEMP_DIR: 'temp',
  LOGS_DIR: 'ProjectRelay',
} as const;

/** Application limits */
export const LIMITS = {
  MAX_SCREENSHOT_WIDTH: 4096,
  MAX_SCREENSHOT_HEIGHT: 4096,
  MAX_SCREENSHOT_SIZE_MB: 10,
  MAX_TRANSCRIPT_LENGTH: 10000,
  MAX_PROMPT_WORDS: 300,
  MAX_OVERLAY_HISTORY: 50,
} as const;

/** Provider defaults */
export const DEFAULT_RETRY_CONFIG = {
  maxAttempts: 3,
  baseDelayMs: 1000,
  maxDelayMs: 30000,
  multiplier: 2,
  jitter: 0.3,
} as const;

/** Default provider timeout (30 seconds) */
export const DEFAULT_PROVIDER_TIMEOUT_MS = 30_000;

/** Provider health check interval (60 seconds) */
export const PROVIDER_HEALTH_CHECK_INTERVAL_MS = 60_000;

/** IPC channel name constants */
export const IPC_CHANNELS = {
  CONFIG_GET: 'config:get',
  CONFIG_SET: 'config:set',
  CONFIG_GET_SECRET: 'config:get-secret',
  CONFIG_SET_SECRET: 'config:set-secret',
  CONFIG_EXPORT: 'config:export',
  CONFIG_IMPORT: 'config:import',
  SESSION_START: 'session:start',
  SESSION_STOP: 'session:stop',
  SESSION_GET_STATUS: 'session:get-status',
  OVERLAY_TOGGLE: 'overlay:toggle',
  OVERLAY_SET_POSITION: 'overlay:set-position',
  OVERLAY_SET_SIZE: 'overlay:set-size',
  OVERLAY_SET_OPACITY: 'overlay:set-opacity',
  OVERLAY_SET_CLICK_THROUGH: 'overlay:set-click-through',
  PROVIDER_TEST_CONNECTION: 'provider:test-connection',
  PROVIDER_GET_MODELS: 'provider:get-models',
  SCREENSHOT_CAPTURE: 'screenshot:capture',
  HOTKEY_UPDATE: 'hotkey:update',
} as const;
