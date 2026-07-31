/**
 * Audio Session Manager.
 *
 * Manages audio session lifecycle.
 * Tracks session state, duration, chunks captured, and segments generated.
 * Integrates with EventBus for state change notifications.
 */

import type {
  AudioSession,
  AudioSessionState,
  AudioCaptureConfig,
} from '../../shared/types/audio.types';
import type { TranscriptSegment } from '../../shared/types/session.types';
import type { LoggerService } from '../services/logger.service';
import { BaseService } from '../services/base.service';
import { EventBus } from '../events/event-bus';

const SOURCE = 'AudioSessionManager';

export class AudioSessionManager extends BaseService {
  private logger: LoggerService;
  private eventBus: EventBus;

  /** Active session */
  private session: AudioSession | null = null;

  constructor(logger: LoggerService, eventBus: EventBus) {
    super(SOURCE);
    this.logger = logger;
    this.eventBus = eventBus;
  }

  /**
   * Start a new audio session.
   */
  startSession(config: AudioCaptureConfig): AudioSession {
    if (this.session && this.session.state !== 'idle') {
      this.logger.warn(SOURCE, 'Stopping previous session before starting new one');
      this.stopSession();
    }

    const sessionId = `session-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    this.session = {
      sessionId,
      startTime: Date.now(),
      state: 'listening',
      config,
      chunksCaptured: 0,
      totalDurationMs: 0,
      segments: [],
    };

    this.logger.info(SOURCE, `Session started: ${sessionId}`);
    this.emitStateChange('listening');
    return this.session;
  }

  /**
   * Record a chunk capture.
   */
  recordChunk(durationMs: number): void {
    if (!this.session) return;

    this.session.chunksCaptured++;
    this.session.totalDurationMs += durationMs;
  }

  /**
   * Add a transcription segment.
   */
  addSegment(segment: TranscriptSegment): void {
    if (!this.session) return;

    this.session.segments.push(segment);
  }

  /**
   * Update session state.
   */
  setState(state: AudioSessionState): void {
    if (!this.session) return;

    this.session.state = state;
    this.emitStateChange(state);
  }

  /**
   * Stop the current session.
   */
  stopSession(): AudioSession | null {
    if (!this.session) return null;

    const ended = { ...this.session };
    this.logger.info(
      SOURCE,
      `Session stopped: ${ended.sessionId} (${ended.totalDurationMs}ms, ${ended.chunksCaptured} chunks)`,
    );

    this.emitStateChange('idle');
    this.session = null;
    return ended;
  }

  /**
   * Get the active session.
   */
  getSession(): AudioSession | null {
    return this.session;
  }

  /**
   * Get session ID.
   */
  getSessionId(): string | null {
    return this.session?.sessionId ?? null;
  }

  /**
   * Check if a session is active.
   */
  hasActiveSession(): boolean {
    return this.session !== null && this.session.state !== 'idle' && this.session.state !== 'error';
  }

  // ─── Private ────────────────────────────────────────────────

  private emitStateChange(state: AudioSessionState): void {
    if (!this.session) return;

    try {
      this.eventBus.emit('audio:session-state-changed', {
        sessionId: this.session.sessionId,
        state,
      });

      if (state === 'listening') {
        this.eventBus.emit('audio:recording-started', {
          sessionId: this.session.sessionId,
          source: this.session.config.source,
        });
      }

      if (state === 'idle' || state === 'error') {
        this.eventBus.emit('audio:recording-stopped', {
          sessionId: this.session.sessionId,
          durationMs: this.session.totalDurationMs,
        });
      }
    } catch {
      // Best-effort
    }
  }
}
