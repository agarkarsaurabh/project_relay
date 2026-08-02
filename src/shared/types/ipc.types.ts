/**
 * IPC type definitions.
 *
 * Defines the contract between renderer and main process.
 * Both sides must agree on channel names and payload shapes.
 */

import type { AppConfig } from './config.types';
import type { OverlayState } from './overlay.types';

/** IPC channel names — must match preload.ts validChannels */
export type IpcChannel =
  // Config
  | 'config:get'
  | 'config:set'
  | 'config:get-secret'
  | 'config:set-secret'
  | 'config:export'
  | 'config:import'
  // Session
  | 'session:start'
  | 'session:stop'
  | 'session:get-status'
  // Overlay
  | 'overlay:toggle'
  | 'overlay:set-position'
  | 'overlay:set-size'
  | 'overlay:set-opacity'
  | 'overlay:set-click-through'
  // Provider
  | 'provider:test-connection'
  | 'provider:get-models'
  | 'provider:health'
  | 'provider:metrics'
  // Screenshot
  | 'screenshot:capture'
  // Hotkey
  | 'hotkey:update'
  // Events (main → renderer)
  | 'transcript:updated'
  | 'response:chunk'
  | 'response:complete'
  | 'response:error'
  | 'session:state-changed'
  | 'provider:state-changed'
  | 'config:changed';

/** IPC channels that go from main → renderer (via event emitter) */
export type IpcEventChannel =
  | 'transcript:updated'
  | 'response:chunk'
  | 'response:complete'
  | 'response:error'
  | 'session:state-changed'
  | 'provider:state-changed'
  | 'config:changed';

/** IPC channels that go from renderer → main (via invoke) */
export type IpcInvokeChannel = Exclude<IpcChannel, IpcEventChannel>;

/** IPC request/response types for each invoke channel */
export interface IpcInvokeMap {
  'config:get': {
    result: AppConfig;
  };
  'config:set': {
    payload: Partial<AppConfig>;
    result: void;
  };
  'config:get-secret': {
    payload: { key: string };
    result: boolean;
  };
  'config:set-secret': {
    payload: { key: string; value: string };
    result: void;
  };
  'config:export': {
    result: string;
  };
  'config:import': {
    payload: string;
    result: void;
  };
  'session:start': {
    result: { sessionId: string };
  };
  'session:stop': {
    result: void;
  };
  'session:get-status': {
    result: { state: OverlayState; sessionId: string | null };
  };
  'overlay:toggle': {
    result: void;
  };
  'overlay:set-position': {
    payload: { x: number; y: number };
    result: void;
  };
  'overlay:set-size': {
    payload: { width: number; height: number };
    result: void;
  };
  'overlay:set-opacity': {
    payload: { opacity: number };
    result: void;
  };
  'overlay:set-click-through': {
    payload: { enabled: boolean };
    result: void;
  };
  'provider:test-connection': {
    payload?: { providerName: string };
    result: { success: boolean; error?: string };
  };
  'provider:get-models': {
    payload?: { providerIndex: number };
    result: Array<{ id: string; name: string }>;
  };
  'provider:health': {
    result: Array<{ provider: string; health: string; latencyMs?: number }>;
  };
  'provider:metrics': {
    result: Record<string, unknown>;
  };
  'screenshot:capture': {
    result: { data: string; format: 'png' | 'jpeg' } | null;
  };
  'hotkey:update': {
    payload: Record<string, string>;
    result: void;
  };
}

/** Typed IPC event payloads (main → renderer) */
export interface IpcEventMap {
  'transcript:updated': { sessionId: string; segment: unknown };
  'response:chunk': { sessionId: string; chunk: unknown };
  'response:complete': { sessionId: string };
  'response:error': { sessionId: string; error: string };
  'session:state-changed': { sessionId?: string; state: OverlayState };
  'provider:state-changed': { provider: string; state: string };
  'config:changed': { config: AppConfig };
}
