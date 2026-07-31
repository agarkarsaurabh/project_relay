/**
 * Overlay store.
 *
 * Manages overlay display state for the overlay window.
 * This store only exists in the renderer process.
 * Persistent overlay settings (position, size, opacity) live in config.
 */

import { create } from 'zustand';

export type OverlayState =
  'hidden' | 'listening' | 'transcribing' | 'thinking' | 'streaming' | 'completed' | 'error';

interface OverlayStore {
  /** Current overlay FSM state */
  overlayState: OverlayState;
  /** Whether the overlay is visible */
  isVisible: boolean;
  /** Current AI response (accumulated tokens) */
  currentResponse: string;
  /** Streaming status */
  streamingStatus: 'idle' | 'streaming' | 'complete' | 'error';
  /** Current transcription text */
  transcriptionText: string;
  /** Last error message */
  lastError: string | null;
  /** Provider name */
  providerName: string;
  /** Model name */
  modelName: string;

  actions: {
    setOverlayState: (state: OverlayState) => void;
    setVisible: (visible: boolean) => void;
    toggleVisibility: () => void;
    appendResponse: (token: string) => void;
    setStreamingStatus: (status: 'idle' | 'streaming' | 'complete' | 'error') => void;
    clearResponse: () => void;
    setTranscription: (text: string) => void;
    setError: (error: string | null) => void;
    setProvider: (name: string, model: string) => void;
    reset: () => void;
  };
}

const initialState = {
  overlayState: 'hidden' as OverlayState,
  isVisible: false,
  currentResponse: '',
  streamingStatus: 'idle' as const,
  transcriptionText: '',
  lastError: null,
  providerName: '',
  modelName: '',
};

export const useOverlayStore = create<OverlayStore>((set) => ({
  ...initialState,

  actions: {
    setOverlayState: (overlayState) => set({ overlayState }),
    setVisible: (isVisible) => set({ isVisible }),
    toggleVisibility: () => set((s) => ({ isVisible: !s.isVisible })),
    appendResponse: (token) => set((s) => ({ currentResponse: s.currentResponse + token })),
    setStreamingStatus: (streamingStatus) => set({ streamingStatus }),
    clearResponse: () => set({ currentResponse: '', streamingStatus: 'idle' }),
    setTranscription: (transcriptionText) => set({ transcriptionText }),
    setError: (lastError) => set({ lastError, streamingStatus: 'error', overlayState: 'error' }),
    setProvider: (providerName, modelName) => set({ providerName, modelName }),
    reset: () => set(initialState),
  },
}));

// Selector hooks for fine-grained re-renders
export const useOverlayState = () => useOverlayStore((s) => s.overlayState);
export const useOverlayVisible = () => useOverlayStore((s) => s.isVisible);
export const useOverlayActions = () => useOverlayStore((s) => s.actions);
