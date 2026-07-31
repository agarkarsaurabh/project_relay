/**
 * Session types.
 */

/** Session state */
export type SessionState = 'idle' | 'listening' | 'processing' | 'responding' | 'error';

/** A transcript segment from the transcription engine */
export interface TranscriptSegment {
  id: string;
  text: string;
  isPartial: boolean;
  timestamp: number;
  confidence: number;
}

/** A question detected in the transcript */
export interface DetectedQuestion {
  id: string;
  text: string;
  timestamp: number;
  confidence: number;
}

/**
 * A response chunk from the provider.
 * Mirrors the shape of ProviderChunk (provider.types.ts)
 * but lives in the session domain for session-level processing.
 */
export interface ResponseChunk {
  type: 'token' | 'done' | 'error';
  content?: string;
  usage?: TokenUsage;
  error?: string;
}

/** Token usage from provider response */
export interface TokenUsage {
  promptTokens: number;
  completionTokens: number;
}

/** Full session data */
export interface Session {
  id: string;
  startTime: number;
  endTime?: number;
  state: SessionState;
  provider: string;
  model: string;
  messages: SessionMessage[];
}

/** A single message in the session */
export interface SessionMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
  tokenUsage?: TokenUsage;
}
