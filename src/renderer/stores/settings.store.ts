/**
 * Settings store.
 *
 * Mirrors configuration state for UI rendering.
 * Writes go through IPC to the main process ConfigService.
 * This store is a read cache of the last known configuration.
 */

import { create } from 'zustand';
import type { AppConfig, Theme } from '../../shared/types/config.types';
import type { ProviderName } from '../../shared/types/provider.types';
import { DEFAULT_CONFIG } from '../../shared/constants/defaults';

interface SettingsStore {
  config: AppConfig;
  isDirty: boolean;
  lastSaved: number | null;

  actions: {
    setConfig: (config: AppConfig) => void;
    markSaved: () => void;
    updateConfig: (partial: Partial<AppConfig>) => void;
    setTheme: (theme: Theme) => void;
    setProvider: (name: ProviderName, enabled: boolean) => void;
    reset: () => void;
  };
}

export const useSettingsStore = create<SettingsStore>((set) => ({
  config: { ...DEFAULT_CONFIG },
  isDirty: false,
  lastSaved: null,

  actions: {
    setConfig: (config) => set({ config, lastSaved: Date.now(), isDirty: false }),
    markSaved: () => set({ isDirty: false, lastSaved: Date.now() }),
    updateConfig: (partial) =>
      set((state) => ({
        config: { ...state.config, ...partial },
        isDirty: true,
      })),
    setTheme: (theme) =>
      set((state) => ({
        config: {
          ...state.config,
          general: { ...state.config.general, theme },
        },
        isDirty: true,
      })),
    setProvider: (name, enabled) =>
      set((state) => ({
        config: {
          ...state.config,
          providers: state.config.providers.map((p) => (p.name === name ? { ...p, enabled } : p)),
        },
        isDirty: true,
      })),
    reset: () =>
      set({
        config: { ...DEFAULT_CONFIG },
        isDirty: false,
        lastSaved: null,
      }),
  },
}));

export const useConfig = () => useSettingsStore((s) => s.config);
export const useSettingsActions = () => useSettingsStore((s) => s.actions);
