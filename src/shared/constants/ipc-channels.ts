/**
 * IPC channel definitions.
 *
 * Central list of all valid IPC channel names.
 * Used by both preload.ts (whitelist) and IpcService (handler registration).
 */

/** All IPC channels — renderer can invoke these */
export const IPC_INVOKE_CHANNELS = [
  'config:get',
  'config:set',
  'config:get-secret',
  'config:set-secret',
  'config:export',
  'config:import',
  'session:start',
  'session:stop',
  'session:get-status',
  'overlay:toggle',
  'overlay:set-position',
  'overlay:set-size',
  'overlay:set-opacity',
  'overlay:set-click-through',
  'provider:test-connection',
  'provider:get-models',
  'provider:health',
  'provider:metrics',
  'screenshot:capture',
  'hotkey:update',
  'diagnostics:get',
] as const;

/** IPC channels — main process sends these to renderer */
export const IPC_EVENT_CHANNELS = [
  'transcript:updated',
  'response:chunk',
  'response:complete',
  'response:error',
  'session:state-changed',
  'provider:state-changed',
  'config:changed',
  'overlay:state-changed',
  'overlay:streaming-token',
  'overlay:streaming-complete',
  'overlay:display-error',
] as const;

/** All valid channels (invoke + event) */
export const ALL_IPC_CHANNELS = [...IPC_INVOKE_CHANNELS, ...IPC_EVENT_CHANNELS] as const;
