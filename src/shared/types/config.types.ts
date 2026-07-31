/**
 * Configuration types.
 *
 * Config is stored in %LOCALAPPDATA%/ProjectRelay/config.json.
 * Secrets (API keys) are NEVER stored in config — they live in Windows Credential Manager.
 */

import { z } from 'zod';
import type { ProviderName } from './provider.types';

/** Application theme */
export type Theme = 'dark' | 'light' | 'amoled';

/** Send mode for responses */
export type SendMode = 'auto' | 'manual' | 'hybrid';

/** Question detection mode */
export type DetectionMode = 'manual' | 'automatic' | 'hybrid';

/** Audio source type */
export type AudioSource = 'microphone' | 'system' | 'mixed';

/** Overlay position */
export interface OverlayPosition {
  x: number;
  y: number;
}

/** Overlay size */
export interface OverlaySize {
  width: number;
  height: number;
}

/** Provider configuration — API key is a reference, never the actual key */
export interface ProviderConfig {
  name: ProviderName;
  endpoint: string;
  model: string;
  visionModel?: string;
  apiKeyRef: string; // Reference to Windows Credential Manager, not the key itself
  enabled: boolean;
}

/** General settings */
export interface GeneralConfig {
  theme: Theme;
  startMinimized: boolean;
  launchAtStartup: boolean;
  developerMode: boolean;
}

/** Audio settings */
export interface AudioConfig {
  source: AudioSource;
  transcriptionModel: string;
  language: string;
  silenceThreshold: number; // milliseconds
  vadEnabled: boolean;
}

/** Overlay settings */
export interface OverlayConfig {
  opacity: number; // 0.1 to 1.0
  fontSize: number; // pixels
  fontFamily: string;
  position: OverlayPosition;
  size: OverlaySize;
  theme: Theme;
  clickThrough: boolean;
  alwaysOnTop: boolean;
}

/** Hotkey bindings */
export interface HotkeyConfig {
  toggleOverlay: string;
  startSession: string;
  stopSession: string;
  captureScreenshot: string;
  pushToTalk: string;
}

/** Prompt configuration */
export interface PromptConfig {
  role: string;
  domain: string;
  specializations: string[];
  customProfilePath?: string;
}

/** Full application configuration */
export interface AppConfig {
  version: number;
  general: GeneralConfig;
  providers: ProviderConfig[];
  audio: AudioConfig;
  overlay: OverlayConfig;
  hotkeys: HotkeyConfig;
  prompt: PromptConfig;
  sendMode: SendMode;
  detectionMode: DetectionMode;
}

/** Zod schemas for runtime validation */
export const GeneralConfigSchema = z.object({
  theme: z.enum(['dark', 'light', 'amoled']),
  startMinimized: z.boolean(),
  launchAtStartup: z.boolean(),
  developerMode: z.boolean(),
});

export const ProviderConfigSchema = z.object({
  name: z.enum(['openai-compatible', 'gemini', 'omniroute']),
  endpoint: z.string(),
  model: z.string().min(1),
  visionModel: z.string().optional(),
  apiKeyRef: z.string().min(1),
  enabled: z.boolean(),
});

export const AudioConfigSchema = z.object({
  source: z.enum(['microphone', 'system', 'mixed']),
  transcriptionModel: z.string().min(1),
  language: z.string().min(2),
  silenceThreshold: z.number().min(100).max(5000),
  vadEnabled: z.boolean(),
});

export const OverlayConfigSchema = z.object({
  opacity: z.number().min(0.1).max(1.0),
  fontSize: z.number().min(8).max(72),
  fontFamily: z.string().min(1),
  position: z.object({ x: z.number(), y: z.number() }),
  size: z.object({ width: z.number().min(200), height: z.number().min(100) }),
  theme: z.enum(['dark', 'light', 'amoled']),
  clickThrough: z.boolean(),
  alwaysOnTop: z.boolean(),
});

export const HotkeyConfigSchema = z.object({
  toggleOverlay: z.string().min(1),
  startSession: z.string().min(1),
  stopSession: z.string().min(1),
  captureScreenshot: z.string().min(1),
  pushToTalk: z.string().min(1),
});

export const PromptConfigSchema = z.object({
  role: z.string().min(1),
  domain: z.string().min(1),
  specializations: z.array(z.string()),
  customProfilePath: z.string().optional(),
});

export const AppConfigSchema = z.object({
  version: z.number(),
  general: GeneralConfigSchema,
  providers: z.array(ProviderConfigSchema),
  audio: AudioConfigSchema,
  overlay: OverlayConfigSchema,
  hotkeys: HotkeyConfigSchema,
  prompt: PromptConfigSchema,
  sendMode: z.enum(['auto', 'manual', 'hybrid']),
  detectionMode: z.enum(['manual', 'automatic', 'hybrid']),
});
