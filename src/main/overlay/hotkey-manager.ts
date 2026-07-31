/**
 * Hotkey Manager.
 *
 * Manages global keyboard shortcuts using Electron's globalShortcut.
 * Supports configurable accelerators with conflict detection and cleanup.
 */

import { globalShortcut } from 'electron';
import type {
  HotkeyAction,
  HotkeyBinding,
  HotkeyRegistration,
} from '../../shared/types/overlay.types';
import type { EventBus } from '../events/event-bus';
import type { LoggerService } from '../services/logger.service';
import { BaseService } from '../services/base.service';

const SOURCE = 'HotkeyManager';

/** Default hotkey bindings */
const DEFAULT_BINDINGS: HotkeyBinding[] = [
  { action: 'push-to-talk', accelerator: 'Ctrl+Shift+Space', enabled: true },
  { action: 'toggle-overlay', accelerator: 'Ctrl+Shift+H', enabled: true },
  { action: 'cancel-request', accelerator: 'Escape', enabled: true },
  { action: 'hide-overlay', accelerator: 'Ctrl+Shift+H', enabled: true },
  { action: 'start-session', accelerator: 'Ctrl+Shift+S', enabled: true },
];

export class HotkeyManager extends BaseService {
  private logger: LoggerService;
  private eventBus: EventBus;

  /** Registered bindings */
  private bindings: Map<HotkeyAction, HotkeyBinding> = new Map();

  /** Registration state */
  private registrations: Map<HotkeyAction, HotkeyRegistration> = new Map();

  constructor(logger: LoggerService, eventBus: EventBus) {
    super(SOURCE);
    this.logger = logger;
    this.eventBus = eventBus;

    // Initialize with defaults
    for (const binding of DEFAULT_BINDINGS) {
      this.bindings.set(binding.action, { ...binding });
    }
  }

  /**
   * Register all enabled hotkeys.
   */
  registerAll(): void {
    for (const [action, binding] of this.bindings) {
      if (binding.enabled) {
        this.register(action);
      }
    }
  }

  /**
   * Register a single hotkey.
   */
  register(action: HotkeyAction): boolean {
    const binding = this.bindings.get(action);
    if (!binding || !binding.enabled) {
      this.logger.warn(SOURCE, `Cannot register: ${action} (disabled or missing)`);
      return false;
    }

    // Unregister first if already registered
    this.unregister(action);

    try {
      const success = globalShortcut.register(binding.accelerator, () => {
        this.logger.info(SOURCE, `Hotkey pressed: ${action} (${binding.accelerator})`);
        this.handleHotkey(action);
      });

      if (success) {
        this.registrations.set(action, {
          action,
          accelerator: binding.accelerator,
          registered: true,
          timestamp: Date.now(),
        });
        this.logger.info(SOURCE, `Registered: ${action} → ${binding.accelerator}`);
      } else {
        this.logger.warn(SOURCE, `Failed to register: ${action} → ${binding.accelerator}`);
      }

      return success;
    } catch (error) {
      this.logger.error(SOURCE, `Error registering ${action}: ${error}`);
      return false;
    }
  }

  /**
   * Unregister a single hotkey.
   */
  unregister(action: HotkeyAction): void {
    const binding = this.bindings.get(action);
    if (!binding) return;

    try {
      globalShortcut.unregister(binding.accelerator);
      const registration = this.registrations.get(action);
      if (registration) {
        this.registrations.set(action, { ...registration, registered: false });
      }
    } catch {
      // Best-effort cleanup
    }
  }

  /**
   * Unregister all hotkeys.
   */
  unregisterAll(): void {
    for (const action of this.bindings.keys()) {
      this.unregister(action);
    }
    globalShortcut.unregisterAll();
    this.logger.info(SOURCE, 'All hotkeys unregistered');
  }

  /**
   * Update a binding.
   */
  updateBinding(action: HotkeyAction, accelerator: string, enabled: boolean): boolean {
    // Validate no conflict
    const conflict = this.findConflict(action, accelerator);
    if (conflict) {
      this.logger.warn(SOURCE, `Conflict: ${accelerator} already used by ${conflict}`);
      return false;
    }

    const existing = this.bindings.get(action);
    const binding: HotkeyBinding = {
      action,
      accelerator,
      enabled,
    };

    this.bindings.set(action, binding);

    // Re-register if enabled
    if (enabled && existing?.registered) {
      this.register(action);
    } else if (!enabled) {
      this.unregister(action);
    }

    this.logger.info(
      SOURCE,
      `Updated binding: ${action} → ${accelerator} (${enabled ? 'enabled' : 'disabled'})`,
    );
    return true;
  }

  /**
   * Get all registrations.
   */
  getRegistrations(): HotkeyRegistration[] {
    return Array.from(this.registrations.values());
  }

  /**
   * Get a binding.
   */
  getBinding(action: HotkeyAction): HotkeyBinding | undefined {
    return this.bindings.get(action);
  }

  /**
   * Handle hotkey press — emit event.
   */
  private handleHotkey(action: HotkeyAction): void {
    try {
      this.eventBus.emit('overlay:hotkey-pressed', {
        action,
        timestamp: Date.now(),
      });
    } catch {
      // Best-effort
    }

    // Handle cancel specially
    if (action === 'cancel-request') {
      try {
        this.eventBus.emit('overlay:cancel-request', {});
      } catch {
        // Best-effort
      }
    }
  }

  /**
   * Find accelerator conflict.
   */
  private findConflict(excludeAction: HotkeyAction, accelerator: string): HotkeyAction | null {
    for (const [action, binding] of this.bindings) {
      if (action !== excludeAction && binding.accelerator === accelerator && binding.enabled) {
        return action;
      }
    }
    return null;
  }
}
