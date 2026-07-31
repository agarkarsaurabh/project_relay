/**
 * Session store.
 *
 * Tracks session lifecycle, state, and metadata in the renderer.
 * All business logic remains in the main process.
 * This store only mirrors state for UI rendering.
 */

import { create } from 'zustand';
import type { SessionState, Session } from '../../shared/types/session.types';

interface SessionStore {
  currentSession: Session | null;
  sessionState: SessionState;
  sessionHistory: Session[];
  isLoading: boolean;
  error: string | null;

  actions: {
    setSessionState: (state: SessionState) => void;
    setCurrentSession: (session: Session | null) => void;
    addToHistory: (session: Session) => void;
    setLoading: (loading: boolean) => void;
    setError: (error: string | null) => void;
    reset: () => void;
  };
}

const initialState = {
  currentSession: null,
  sessionState: 'idle' as SessionState,
  sessionHistory: [],
  isLoading: false,
  error: null,
};

export const useSessionStore = create<SessionStore>((set) => ({
  ...initialState,

  actions: {
    setSessionState: (sessionState) => set({ sessionState }),
    setCurrentSession: (currentSession) => set({ currentSession }),
    addToHistory: (session) =>
      set((state) => ({
        sessionHistory: [session, ...state.sessionHistory].slice(0, 50),
      })),
    setLoading: (isLoading) => set({ isLoading }),
    setError: (error) => set({ error }),
    reset: () => set(initialState),
  },
}));

// Selector hooks for fine-grained re-renders
export const useSessionState = () => useSessionStore((s) => s.sessionState);
export const useCurrentSession = () => useSessionStore((s) => s.currentSession);
export const useSessionActions = () => useSessionStore((s) => s.actions);
