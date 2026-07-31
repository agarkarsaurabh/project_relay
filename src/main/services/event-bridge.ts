/**
 * Event Bridge.
 *
 * Bridges the main-process EventBus to renderer-process IPC windows.
 * Listens to typed EventBus events and forwards them to the correct
 * renderer window via IpcService.sendToRenderer().
 *
 * This is the ONLY path through which EventBus events reach the renderer.
 */

import type { EventBus } from '../events/event-bus';
import type { IpcService } from './ipc.service';
import type { LoggerService } from './logger.service';
import { BaseService } from './base.service';
import type { EventName } from '../../shared/types/event.types';

const SOURCE = 'EventBridge';

/**
 * Mapping: EventBus event → IPC channel + payload transformer.
 * Only events listed here are forwarded to renderers.
 */
interface BridgeMapping {
  /** EventBus event name */
  event: EventName;
  /** IPC channel to send to renderer */
  channel: string;
  /** Transform EventBus payload to IPC payload (identity by default) */
  transform?: (payload: unknown) => unknown;
}

/**
 * Default bridge mappings.
 * Covers all events that renderers need to receive.
 */
const BRIDGE_MAPPINGS: BridgeMapping[] = [
  // Transcript events → overlay
  {
    event: 'audio:transcription-completed',
    channel: 'transcript:updated',
    transform: (p) => ({
      segment: (p as { sessionId: string; segmentId: string; text: string }).text,
    }),
  },

  // Provider response events → overlay
  // (These are emitted by ProviderManager during streaming — forward directly)
  {
    event: 'overlay:streaming-token',
    channel: 'response:chunk',
    transform: (p) => ({
      chunk: { type: 'token' as const, content: (p as { token: string }).token },
    }),
  },
  {
    event: 'overlay:streaming-complete',
    channel: 'response:complete',
    transform: () => ({ chunk: { type: 'done' as const } }),
  },
  {
    event: 'overlay:display-error',
    channel: 'response:error',
    transform: (p) => ({ error: (p as { error: string }).error }),
  },

  // Session state → all windows
  {
    event: 'audio:session-state-changed',
    channel: 'session:state-changed',
    transform: (p) => ({
      state: (p as { sessionId: string; state: string }).state,
      sessionId: (p as { sessionId: string }).sessionId,
    }),
  },

  // Overlay state → overlay
  { event: 'overlay:state-changed', channel: 'overlay:state-changed' },

  // Config changes → main
  { event: 'config:changed', channel: 'config:changed' },

  // Provider health → main
  {
    event: 'audio:health-updated',
    channel: 'provider:state-changed',
    transform: (p) => ({
      component: (p as { component: string; health: string }).component,
      health: (p as { component: string; health: string }).health,
    }),
  },
];

export class EventBridge extends BaseService {
  private eventBus: EventBus;
  private ipcService: IpcService;
  private logger: LoggerService;
  private unlisteners: Array<() => void> = [];

  constructor(eventBus: EventBus, ipcService: IpcService, logger: LoggerService) {
    super(SOURCE);
    this.eventBus = eventBus;
    this.ipcService = ipcService;
    this.logger = logger;
  }

  /**
   * Start bridging events.
   */
  async start(): Promise<void> {
    await super.start();

    for (const mapping of BRIDGE_MAPPINGS) {
      const unlisten = this.eventBus.on(mapping.event, (payload: unknown) => {
        try {
          const transformed = mapping.transform ? mapping.transform(payload) : payload;
          this.ipcService.sendToRenderer(mapping.channel as never, transformed as never);
        } catch (error) {
          this.logger.warn(SOURCE, `Failed to bridge event "${mapping.event}": ${error}`);
        }
      });
      this.unlisteners.push(unlisten);
    }

    this.logger.info(
      SOURCE,
      `EventBridge started — bridging ${BRIDGE_MAPPINGS.length} event mappings`,
    );
  }

  /**
   * Stop bridging and clean up listeners.
   */
  async stop(): Promise<void> {
    for (const unlisten of this.unlisteners) {
      unlisten();
    }
    this.unlisteners = [];
    await super.stop();
  }
}
