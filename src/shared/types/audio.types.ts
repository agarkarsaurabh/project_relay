/**
 * Audio Pipeline Types.
 *
 * All types used by the Audio Pipeline subsystem.
 * Provider-independent — no transcription provider logic here.
 */

import type { TranscriptSegment } from './session.types';

// ─── Audio Capture ─────────────────────────────────────────────

/** Audio source type */
export type AudioSource = 'microphone' | 'system' | 'mixed';

/** Audio chunk from the capture pipeline */
export interface AudioChunk {
  /** Unique identifier */
  id: string;

  /** Raw PCM audio data (float32, interleaved) */
  data: Float32Array;

  /** Sample rate in Hz (typically 16000) */
  sampleRate: number;

  /** Timestamp when chunk was captured (ms since epoch) */
  timestamp: number;

  /** Duration of chunk in milliseconds */
  duration: number;

  /** Number of channels (1 = mono, 2 = stereo) */
  channels: number;
}

/** Audio capture configuration */
export interface AudioCaptureConfig {
  /** Audio source */
  source: AudioSource;

  /** Sample rate in Hz */
  sampleRate: number;

  /** Number of channels */
  channels: number;

  /** Chunk duration in milliseconds */
  chunkDurationMs: number;

  /** Device ID (optional — system default if omitted) */
  deviceId?: string;
}

// ─── Audio Buffer ──────────────────────────────────────────────

/** Audio buffer configuration */
export interface AudioBufferConfig {
  /** Maximum buffer size in chunks */
  maxChunks: number;

  /** Maximum total duration in milliseconds */
  maxDurationMs: number;

  /** Auto-flush when buffer reaches this size (0 = disabled) */
  autoFlushThresholdMs: number;
}

/** Buffer state */
export interface AudioBufferState {
  /** Current number of chunks in buffer */
  chunkCount: number;

  /** Total duration of buffered audio in ms */
  totalDurationMs: number;

  /** Whether the buffer is full */
  isFull: boolean;

  /** Whether the buffer is empty */
  isEmpty: boolean;
}

// ─── Audio Session ─────────────────────────────────────────────

/** Audio session state */
export type AudioSessionState =
  'idle' | 'listening' | 'recording' | 'processing' | 'transcribing' | 'error';

/** An active audio session */
export interface AudioSession {
  /** Unique session identifier */
  sessionId: string;

  /** Session start time */
  startTime: number;

  /** Current state */
  state: AudioSessionState;

  /** Active audio configuration */
  config: AudioCaptureConfig;

  /** Total chunks captured */
  chunksCaptured: number;

  /** Total duration captured in ms */
  totalDurationMs: number;

  /** Transcription segments generated */
  segments: TranscriptSegment[];
}

// ─── Transcription ─────────────────────────────────────────────

/** Transcription engine interface */
export interface TranscriptionEngine {
  /** Process audio and return a transcript segment */
  transcribe(audio: Float32Array, sampleRate: number): Promise<TranscriptSegment>;

  /** Check if the engine is ready */
  isReady(): boolean;

  /** Initialize the engine */
  initialize(config: WhisperConfig): Promise<void>;

  /** Dispose of the engine */
  dispose(): Promise<void>;

  /** Get health status */
  getHealth(): TranscriptionHealth;
}

/** Transcription health */
export interface TranscriptionHealth {
  ready: boolean;
  model: string;
  pid?: number;
  uptimeMs?: number;
}

/** Whisper configuration */
export interface WhisperConfig {
  /** Whisper model name (tiny, base, small, medium, large-v3) */
  model: string;

  /** Language code (en, es, fr, etc.) */
  language: string;

  /** Compute type */
  computeType: 'int8' | 'float16' | 'float32';

  /** Device (cpu or cuda) */
  device: 'cpu' | 'cuda';

  /** Number of CPU threads (0 = auto) */
  cpuThreads?: number;

  /** Enable VAD filtering */
  vadFilter?: boolean;

  /** Initial prompt for context */
  initialPrompt?: string;
}

/** Whisper process state */
export type WhisperProcessState = 'stopped' | 'starting' | 'running' | 'error' | 'restarting';

/** Whisper process info */
export interface WhisperProcessInfo {
  pid: number;
  state: WhisperProcessState;
  model: string;
  uptimeMs: number;
  restartCount: number;
  lastError?: string;
  port?: number;
}

// ─── Transcript Validation ─────────────────────────────────────

/** Transcript validation result */
export interface TranscriptValidation {
  valid: boolean;
  cleaned: string;
  reasons: TranscriptRejectionReason[];
}

/** Transcript rejection reasons */
export type TranscriptRejectionReason =
  | 'empty'
  | 'too-short'
  | 'duplicate'
  | 'excessive-silence'
  | 'invalid-utf8'
  | 'excessive-repetition'
  | 'low-confidence';

// ─── Audio Metrics ─────────────────────────────────────────────

/** Audio pipeline metrics */
export interface AudioMetrics {
  /** Recording metrics */
  recording: {
    totalSessions: number;
    totalDurationMs: number;
    averageSessionDurationMs: number;
  };

  /** Transcription metrics */
  transcription: {
    totalTranscriptions: number;
    successfulTranscriptions: number;
    failedTranscriptions: number;
    averageLatencyMs: number;
  };

  /** Buffer metrics */
  buffer: {
    totalFlushes: number;
    averageFlushSizeMs: number;
    peakUsageMs: number;
  };

  /** Whisper metrics */
  whisper: {
    restartCount: number;
    averageResponseTimeMs: number;
    totalRequests: number;
  };
}

// ─── Audio Diagnostics ─────────────────────────────────────────

/** Audio diagnostics report */
export interface AudioDiagnosticsReport {
  /** Microphone status */
  microphone: {
    available: boolean;
    active: boolean;
    deviceId?: string;
    deviceLabel?: string;
  };

  /** Whisper status */
  whisper: WhisperProcessInfo;

  /** Active session info */
  session: AudioSession | null;

  /** Buffer health */
  buffer: AudioBufferState;

  /** Configuration */
  config: AudioCaptureConfig;

  /** Metrics */
  metrics: AudioMetrics;

  /** Error history */
  errors: Array<{
    code: string;
    message: string;
    timestamp: number;
  }>;
}

// ─── Audio Events ──────────────────────────────────────────────

/** Audio pipeline event types */
export interface AudioEventMap {
  'audio:recording-started': { sessionId: string; source: AudioSource };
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
  'audio:session-state-changed': { sessionId: string; state: AudioSessionState };
}
