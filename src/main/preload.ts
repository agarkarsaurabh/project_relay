/**
 * Preload Script.
 *
 * This script runs in the renderer's context BEFORE the page loads.
 * It uses contextBridge to expose a safe, validated API to the renderer.
 * The renderer NEVER has direct access to Node.js or Electron APIs.
 */

import { contextBridge, ipcRenderer } from 'electron';
import { IPC_EVENT_CHANNELS } from '../shared/constants/ipc-channels';

/** Valid event channels that the renderer can listen to */
const VALID_EVENT_CHANNELS: readonly string[] = IPC_EVENT_CHANNELS;

/**
 * Create the API surface exposed to the renderer.
 * This is the ONLY way the renderer communicates with the main process.
 */
const relayApi = {
  /**
   * Configuration management.
   */
  config: {
    /** Get the full application configuration */
    get: (): Promise<unknown> => ipcRenderer.invoke('config:get'),

    /** Set (update) the application configuration */
    set: (config: unknown): Promise<unknown> => ipcRenderer.invoke('config:set', config),

    /** Check if a secret (API key) exists */
    getSecret: (key: string): Promise<unknown> => ipcRenderer.invoke('config:get-secret', { key }),

    /** Store a secret (API key) */
    setSecret: (key: string, value: string): Promise<unknown> =>
      ipcRenderer.invoke('config:set-secret', { key, value }),

    /** Export configuration as JSON */
    exportConfig: (): Promise<unknown> => ipcRenderer.invoke('config:export'),

    /** Import configuration from JSON */
    importConfig: (json: string): Promise<unknown> => ipcRenderer.invoke('config:import', json),
  },

  /**
   * Session management.
   */
  session: {
    /** Start a new session */
    start: (): Promise<unknown> => ipcRenderer.invoke('session:start'),

    /** Stop the current session */
    stop: (): Promise<unknown> => ipcRenderer.invoke('session:stop'),

    /** Get current session status */
    getStatus: (): Promise<unknown> => ipcRenderer.invoke('session:get-status'),
  },

  /**
   * Overlay window control.
   */
  overlay: {
    /** Toggle overlay visibility */
    toggle: (): Promise<unknown> => ipcRenderer.invoke('overlay:toggle'),

    /** Set overlay position */
    setPosition: (x: number, y: number): Promise<unknown> =>
      ipcRenderer.invoke('overlay:set-position', { x, y }),

    /** Set overlay size */
    setSize: (width: number, height: number): Promise<unknown> =>
      ipcRenderer.invoke('overlay:set-size', { width, height }),

    /** Set overlay opacity (0.1 to 1.0) */
    setOpacity: (opacity: number): Promise<unknown> =>
      ipcRenderer.invoke('overlay:set-opacity', { opacity }),

    /** Toggle click-through mode */
    setClickThrough: (enabled: boolean): Promise<unknown> =>
      ipcRenderer.invoke('overlay:set-click-through', { enabled }),
  },

  /**
   * Provider management.
   */
  provider: {
    /** Test connection to the configured provider (pass provider name for non-enabled providers) */
    testConnection: (providerName?: string): Promise<unknown> =>
      ipcRenderer.invoke(
        'provider:test-connection',
        providerName !== undefined ? { providerName } : undefined,
      ),

    /** Get available models from the provider */
    getModels: (providerIndex?: number): Promise<unknown> =>
      ipcRenderer.invoke(
        'provider:get-models',
        providerIndex !== undefined ? { providerIndex } : undefined,
      ),
  },

  /**
   * Screenshot capture.
   */
  screenshot: {
    /** Capture a screenshot */
    capture: (): Promise<unknown> => ipcRenderer.invoke('screenshot:capture'),
  },

  /**
   * Hotkey management.
   */
  hotkey: {
    /** Update hotkey bindings */
    update: (bindings: Record<string, string>): Promise<unknown> =>
      ipcRenderer.invoke('hotkey:update', bindings),
  },

  /**
   * Diagnostics.
   */
  diagnostics: {
    /** Get application diagnostics */
    get: (): Promise<unknown> => ipcRenderer.invoke('diagnostics:get'),
  },

  /**
   * Event listener management (main → renderer).
   */
  on: (channel: string, callback: (...args: unknown[]) => void): (() => void) => {
    if (!VALID_EVENT_CHANNELS.includes(channel)) {
      console.warn(`[Relay] Ignoring invalid event channel: ${channel}`);
      return () => {}; // No-op unsubscribe
    }

    const listener = (_event: Electron.IpcRendererEvent, ...args: unknown[]): void => {
      callback(...args);
    };

    ipcRenderer.on(channel, listener);

    // Return unsubscribe function
    return () => {
      ipcRenderer.removeListener(channel, listener);
    };
  },

  /**
   * Remove a specific event listener.
   */
  off: (channel: string, callback: (...args: unknown[]) => void): void => {
    ipcRenderer.removeListener(channel, callback);
  },
};

// Expose to renderer via contextBridge
contextBridge.exposeInMainWorld('relay', relayApi);

/**
 * Type declaration for the exposed API.
 * This is used by the renderer to get type safety.
 */
export type RelayApi = typeof relayApi;
