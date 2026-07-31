/**
 * Application Status Service.
 *
 * Unified status tracking for the entire application.
 * Single source of truth for application readiness and current operation.
 */

import type { EventBus } from '../events/event-bus';
import type { LoggerService } from './logger.service';
import { BaseService } from './base.service';

const SOURCE = 'ApplicationStatus';

/** Application status states */
export type ApplicationStatus =
  | 'initializing'
  | 'ready'
  | 'recording'
  | 'transcribing'
  | 'thinking'
  | 'streaming'
  | 'error'
  | 'offline';

/** Status detail payload for events */
export interface StatusDetail {
  status: ApplicationStatus;
  message?: string;
  timestamp: number;
}

export class ApplicationStatusService extends BaseService {
  private eventBus: EventBus;
  private logger: LoggerService;

  private _status: ApplicationStatus = 'initializing';
  private _detail: string = '';
  private _lastChanged: number = Date.now();
  private _providerReady = false;
  private _audioReady = false;

  constructor(eventBus: EventBus, logger: LoggerService) {
    super(SOURCE);
    this.eventBus = eventBus;
    this.logger = logger;
  }

  /** Get current status */
  get status(): ApplicationStatus {
    return this._status;
  }

  /** Get status detail message */
  get detail(): string {
    return this._detail;
  }

  /** Get timestamp of last status change */
  get lastChanged(): number {
    return this._lastChanged;
  }

  /** Check if application is fully ready */
  get isReady(): boolean {
    return this._status === 'ready' && this._providerReady && this._audioReady;
  }

  /** Get full status snapshot */
  getStatus(): StatusDetail {
    return {
      status: this._status,
      message: this._detail,
      timestamp: this._lastChanged,
    };
  }

  /** Transition to a new status */
  setStatus(status: ApplicationStatus, detail?: string): void {
    const previous = this._status;
    this._status = status;
    this._detail = detail ?? '';
    this._lastChanged = Date.now();

    this.logger.info(SOURCE, `Status: ${previous} → ${status}${detail ? ` (${detail})` : ''}`);

    this.eventBus.emit('session:state-changed', {
      sessionId: '',
      state: status,
    } as never);
  }

  /** Mark provider as ready/not ready */
  setProviderReady(ready: boolean): void {
    this._providerReady = ready;
    this.evaluateReadiness();
  }

  /** Mark audio as ready/not ready */
  setAudioReady(ready: boolean): void {
    this._audioReady = ready;
    this.evaluateReadiness();
  }

  /** Start recording */
  startRecording(): void {
    this.setStatus('recording', 'Microphone active');
  }

  /** Start transcribing */
  startTranscribing(): void {
    this.setStatus('transcribing', 'Processing audio');
  }

  /** Start thinking (prompt + provider selection) */
  startThinking(): void {
    this.setStatus('thinking', 'Composing request');
  }

  /** Start streaming response */
  startStreaming(): void {
    this.setStatus('streaming', 'Receiving response');
  }

  /** Return to ready state */
  ready(): void {
    this.setStatus('ready');
  }

  /** Report error */
  reportError(message: string): void {
    this.setStatus('error', message);
  }

  /** Mark as offline */
  offline(): void {
    this.setStatus('offline');
  }

  // ─── Private ────────────────────────────────────────────────

  private evaluateReadiness(): void {
    if (this._status === 'initializing' && this._providerReady && this._audioReady) {
      this.setStatus('ready');
    }
  }
}
