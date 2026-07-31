/**
 * Event Bus channel names.
 *
 * All events published/subscribed through the EventBus in the main process.
 */

export const EVENT_NAMES = {
  // Session
  SESSION_STARTED: 'session:started',
  SESSION_STOPPED: 'session:stopped',
  SESSION_STATE_CHANGED: 'session:state-changed',

  // Transcript
  TRANSCRIPT_UPDATED: 'transcript:updated',
  TRANSCRIPT_QUESTION_DETECTED: 'transcript:question-detected',

  // Response
  RESPONSE_CHUNK: 'response:chunk',
  RESPONSE_COMPLETE: 'response:complete',

  // Provider
  PROVIDER_CONNECTED: 'provider:connected',
  PROVIDER_DISCONNECTED: 'provider:disconnected',
  PROVIDER_HEALTH_CHANGED: 'provider:health-changed',
  PROVIDER_ERROR: 'provider:error',
  PROVIDER_REQUEST_STARTED: 'provider:request-started',
  PROVIDER_REQUEST_COMPLETED: 'provider:request-completed',

  // Config
  CONFIG_CHANGED: 'config:changed',

  // Overlay
  OVERLAY_SHOWN: 'overlay:shown',
  OVERLAY_HIDDEN: 'overlay:hidden',

  // Audio
  AUDIO_DEVICE_CONNECTED: 'audio:device-connected',
  AUDIO_DEVICE_DISCONNECTED: 'audio:device-disconnected',
  AUDIO_LEVEL: 'audio:level',
} as const;
