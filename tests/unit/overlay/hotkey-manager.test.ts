/**
 * HotkeyManager tests.
 *
 * Mocks Electron's globalShortcut module.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { HotkeyManager } from '../../../src/main/overlay/hotkey-manager';

// Mock electron globalShortcut
vi.mock('electron', () => ({
  globalShortcut: {
    register: vi.fn(() => true),
    unregister: vi.fn(),
    unregisterAll: vi.fn(),
  },
}));

// Import after mock so we get the mocked version
import { globalShortcut } from 'electron';

function createMockLogger() {
  return {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  };
}

function createMockEventBus() {
  return {
    emit: vi.fn(),
    on: vi.fn(),
    once: vi.fn(),
    use: vi.fn(),
  };
}

describe('HotkeyManager', () => {
  let hm: HotkeyManager;

  beforeEach(() => {
    vi.clearAllMocks();
    hm = new HotkeyManager(createMockLogger() as never, createMockEventBus() as never);
  });

  it('has default bindings', () => {
    const ptt = hm.getBinding('push-to-talk');
    expect(ptt).toBeDefined();
    expect(ptt?.accelerator).toBe('Ctrl+Shift+Space');
    expect(ptt?.enabled).toBe(true);
  });

  it('has toggle-overlay binding', () => {
    const toggle = hm.getBinding('toggle-overlay');
    expect(toggle).toBeDefined();
    expect(toggle?.accelerator).toBe('Ctrl+Shift+H');
  });

  it('registers all enabled hotkeys', () => {
    hm.registerAll();
    expect(globalShortcut.register).toHaveBeenCalled();
  });

  it('registers single hotkey', () => {
    const result = hm.register('push-to-talk');
    expect(result).toBe(true);
    expect(globalShortcut.register).toHaveBeenCalledWith('Ctrl+Shift+Space', expect.any(Function));
  });

  it('unregisters hotkey', () => {
    hm.register('push-to-talk');
    hm.unregister('push-to-talk');
    expect(globalShortcut.unregister).toHaveBeenCalledWith('Ctrl+Shift+Space');
  });

  it('unregisters all hotkeys', () => {
    hm.registerAll();
    hm.unregisterAll();
    expect(globalShortcut.unregisterAll).toHaveBeenCalled();
  });

  it('gets registrations', () => {
    hm.register('push-to-talk');
    const regs = hm.getRegistrations();
    expect(regs.length).toBeGreaterThanOrEqual(1);
    expect(regs.some((r) => r.action === 'push-to-talk')).toBe(true);
  });

  it('updateBinding changes accelerator', () => {
    const result = hm.updateBinding('push-to-talk', 'Ctrl+F5', true);
    expect(result).toBe(true);
    expect(hm.getBinding('push-to-talk')?.accelerator).toBe('Ctrl+F5');
  });

  it('updateBinding rejects conflicts', () => {
    // toggle-overlay uses Ctrl+Shift+H
    // hide-overlay also uses Ctrl+Shift+H by default
    // Try to set push-to-talk to same as toggle-overlay
    const result = hm.updateBinding('push-to-talk', 'Ctrl+Shift+H', true);
    expect(result).toBe(false);
  });

  it('updateBinding allows different accelerator', () => {
    const result = hm.updateBinding('push-to-talk', 'Ctrl+Alt+Space', true);
    expect(result).toBe(true);
  });
});
