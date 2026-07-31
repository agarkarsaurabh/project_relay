/**
 * IPC Client.
 *
 * Typed wrapper around the preload API exposed via contextBridge.
 * The renderer uses this to communicate with the main process.
 * The renderer NEVER imports electron, fs, child_process, or any Node.js module.
 */

import type { RelayApi } from '../../main/preload';

/**
 * The relay API exposed by the preload script.
 * Available as window.relay in the renderer process.
 * Throws if preload script has not loaded — indicates a config or security issue.
 */
const w = window as unknown as { relay?: RelayApi };
if (!w.relay) {
  throw new Error(
    'Preload API not found. window.relay is undefined. ' +
      'This indicates the preload script failed to load or contextBridge is not configured.',
  );
}

/** Typed reference to the preload IPC bridge */
export const relay: RelayApi = w.relay;
