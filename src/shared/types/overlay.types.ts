/**
 * Overlay type definitions.
 *
 * Covers overlay state machine, window management, hotkeys, streaming, and metrics.
 */

// ─── Overlay State Machine ──────────────────────────────────────

/** Overlay FSM states */
export type OverlayState =
  'hidden' | 'listening' | 'transcribing' | 'thinking' | 'streaming' | 'completed' | 'error';

/** Valid state transitions */
export const OVERLAY_TRANSITIONS: Record<OverlayState, OverlayState[]> = {
  hidden: ['listening', 'error'],
  listening: ['transcribing', 'hidden', 'error'],
  transcribing: ['thinking', 'listening', 'error'],
  thinking: ['streaming', 'error'],
  streaming: ['completed', 'error'],
  completed: ['hidden', 'listening'],
  error: ['hidden', 'listening'],
};

/** State transition event payload */
export interface OverlayTransition {
  from: OverlayState;
  to: OverlayState;
  timestamp: number;
  reason?: string;
}

// ─── Hotkey Types ───────────────────────────────────────────────

/** Supported hotkey actions */
export type HotkeyAction =
  'push-to-talk' | 'toggle-overlay' | 'cancel-request' | 'hide-overlay' | 'start-session';

/** Hotkey binding configuration */
export interface HotkeyBinding {
  action: HotkeyAction;
  accelerator: string; // Electron accelerator format: Ctrl+Shift+Space
  enabled: boolean;
  registered?: boolean;
}

/** Hotkey registration state */
export interface HotkeyRegistration {
  action: HotkeyAction;
  accelerator: string;
  registered: boolean;
  timestamp: number;
}

// ─── Streaming Types ────────────────────────────────────────────

/** Streaming chunk from provider (for renderer) */
export interface StreamingChunk {
  token: string;
  isComplete: boolean;
  timestamp: number;
}

/** Streaming status */
export type StreamingStatus = 'idle' | 'streaming' | 'complete' | 'error';

// ─── Overlay Metrics ────────────────────────────────────────────

/** Overlay metrics snapshot */
export interface OverlayMetrics {
  openCount: number;
  averageDisplayLatencyMs: number;
  streamingDurationsMs: number[];
  hotkeyLatenciesMs: number[];
  renderLatenciesMs: number[];
  stateTransitions: number;
  userCancellations: number;
}

/** Overlay diagnostics report */
export interface OverlayDiagnosticsReport {
  currentState: OverlayState;
  isVisible: boolean;
  metrics: OverlayMetrics;
  hotkeyRegistrations: HotkeyRegistration[];
  lastTransition: OverlayTransition | null;
}

// ─── Overlay Configuration ──────────────────────────────────────

/** Overlay appearance configuration (extends existing OverlayConfig) */
export interface OverlayAppearanceConfig {
  opacity: number;
  fontSize: number;
  fontFamily: string;
  width: number;
  height: number;
  cornerRadius: number;
  padding: number;
  lineSpacing: number;
  maxWidth: number;
  theme: 'dark' | 'light' | 'amoled';
}

/** Overlay window configuration */
export interface OverlayWindowConfig {
  alwaysOnTop: boolean;
  clickThrough: boolean;
  showOnStartup: boolean;
  position: { x: number; y: number };
  skipTaskbar: boolean;
  resizable: boolean;
}
