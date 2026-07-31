/**
 * Type declarations for the preload API.
 *
 * This file tells TypeScript about the window.relay object
 * that the preload script exposes via contextBridge.
 */

import type { RelayApi } from '../main/preload';

declare global {
  interface Window {
    relay: RelayApi;
  }
}
