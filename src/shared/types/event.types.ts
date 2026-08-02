/**
 * Event Bus type definitions.
 *
 * All events published through the EventBus must be defined here.
 * This provides type safety for pub/sub communication.
 */

import type { OverlayState } from './overlay.types';
import type { TranscriptSegment, DetectedQuestion, ResponseChunk } from './session.types';
import type { ProviderHealth, ProviderName, TokenUsage } from './provider.types';
import type { AppConfig } from './config.types';

/** Application event map — event name → payload type */
export interface EventMap {
  // Session events
  'session:started': { sessionId: string };
  'session:stopped': { sessionId: string };
  'session:state-changed': { sessionId?: string; state: OverlayState };

  // Transcript events
  'transcript:updated': { sessionId: string; segment: TranscriptSegment };
  'transcript:question-detected': { sessionId: string; question: DetectedQuestion };

  // Response events
  'response:chunk': { sessionId: string; chunk: ResponseChunk };
  'response:complete': { sessionId: string };

  // Provider events
  'provider:connected': { provider: ProviderName; model: string };
  'provider:disconnected': { provider: ProviderName };
  'provider:health-changed': { provider: ProviderName; health: ProviderHealth };
  'provider:error': { provider: ProviderName; error: string };
  'provider:request-started': { requestId: string; provider: ProviderName; model: string };
  'provider:request-completed': { requestId: string; provider: ProviderName; usage?: TokenUsage };

  // Config events
  'config:changed': { config: AppConfig };

  // Overlay events
  'overlay:shown': Record<string, never>;
  'overlay:hidden': Record<string, never>;
  'overlay:state-changed': { from: string; to: string; timestamp: number };
  'overlay:streaming-started': Record<string, never>;
  'overlay:streaming-token': { token: string; timestamp: number };
  'overlay:streaming-complete': Record<string, never>;
  'overlay:display-error': { error: string; timestamp: number };
  'overlay:hotkey-pressed': { action: string; timestamp: number };
  'overlay:cancel-request': Record<string, never>;

  // Audio Pipeline events
  'audio:recording-started': { sessionId: string; source: string };
  'audio:recording-stopped': { sessionId: string; durationMs: number };
  'audio:chunk-captured': { sessionId: string; chunkId: string; durationMs: number };
  'audio:buffer-flushed': { sessionId: string; chunkCount: number; durationMs: number };
  'audio:transcription-started': { sessionId: string; chunkDurationMs: number };
  'audio:transcription-completed': {
    sessionId: string;
    segmentId: string;
    text: string;
    latencyMs: number;
  };
  'audio:transcription-failed': { sessionId: string; error: string };
  'audio:whisper-started': { pid: number; model: string };
  'audio:whisper-stopped': { pid: number; reason: string };
  'audio:health-updated': { component: string; health: string };
  'audio:session-state-changed': { sessionId: string; state: string };

  // Prompt Engine events
  'prompt:created': { layersIncluded: string[]; totalTokens: number; compositionTimeMs: number };
}

/** Event name type — derived from EventMap */
export type EventName = keyof EventMap;

/** Event handler function type */
export type EventHandler<T = unknown> = (payload: T) => void | Promise<void>;
