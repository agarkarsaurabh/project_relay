/**
 * Provider store.
 *
 * Tracks provider connection state, health, and model info in the renderer.
 * All provider communication goes through main process IPC.
 * This store only mirrors state for UI rendering.
 */

import { create } from 'zustand';
import type { ProviderName } from '../../shared/types/provider.types';

interface ProviderState {
  activeProvider: ProviderName | null;
  activeModel: string | null;
  isConnected: boolean;
  isTesting: boolean;
  lastTestResult: { success: boolean; error?: string } | null;
  models: Array<{ id: string; name: string }>;

  actions: {
    setActiveProvider: (provider: ProviderName | null) => void;
    setActiveModel: (model: string | null) => void;
    setConnected: (connected: boolean) => void;
    setTesting: (testing: boolean) => void;
    setTestResult: (result: { success: boolean; error?: string } | null) => void;
    setModels: (models: Array<{ id: string; name: string }>) => void;
    reset: () => void;
  };
}

const initialState = {
  activeProvider: null,
  activeModel: null,
  isConnected: false,
  isTesting: false,
  lastTestResult: null,
  models: [],
};

export const useProviderStore = create<ProviderState>((set) => ({
  ...initialState,

  actions: {
    setActiveProvider: (activeProvider) => set({ activeProvider }),
    setActiveModel: (activeModel) => set({ activeModel }),
    setConnected: (isConnected) => set({ isConnected }),
    setTesting: (isTesting) => set({ isTesting }),
    setTestResult: (lastTestResult) => set({ lastTestResult }),
    setModels: (models) => set({ models }),
    reset: () => set(initialState),
  },
}));

export const useProviderActions = () => useProviderStore((s) => s.actions);
