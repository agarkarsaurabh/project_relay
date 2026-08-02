/**
 * Window Service.
 *
 * Manages all Electron BrowserWindow instances.
 * Handles creation, positioning, and lifecycle of main and overlay windows.
 */

import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

import { BrowserWindow, screen } from 'electron';
import { ERROR_CODES, AppError } from '../../shared/constants/errors';
import type { LoggerService } from './logger.service';
import { BaseService } from './base.service';

const SOURCE = 'WindowService';

/** Secure WebPreferences shared across all windows */
const SECURE_WEB_PREFERENCES: Electron.WebPreferences = {
  nodeIntegration: false,
  contextIsolation: true,
  sandbox: true,
  webSecurity: true,
  allowRunningInsecureContent: false,
  experimentalFeatures: false,
  nodeIntegrationInWorker: false,
  nodeIntegrationInSubFrames: false,
  enableWebSQL: false,
  spellcheck: false,
};

export class WindowService extends BaseService {
  private mainWindow: BrowserWindow | null = null;
  private overlayWindow: BrowserWindow | null = null;
  private logger: LoggerService;

  constructor(logger: LoggerService) {
    super(SOURCE);
    this.logger = logger;
  }

  /**
   * Create the main application window.
   */
  createMainWindow(): BrowserWindow {
    if (this.mainWindow) {
      this.logger.warn(SOURCE, 'Main window already exists');
      return this.mainWindow;
    }

    try {
      this.mainWindow = new BrowserWindow({
        width: 900,
        height: 700,
        minWidth: 600,
        minHeight: 400,
        title: 'Project Relay',
        show: false,
        webPreferences: {
          ...SECURE_WEB_PREFERENCES,
          preload: path.join(__dirname, 'preload.js'),
        },
      });

      this.mainWindow.webContents.on('will-navigate', (event) => {
        event.preventDefault();
      });

      this.mainWindow.webContents.setWindowOpenHandler(() => {
        return { action: 'deny' };
      });

      this.mainWindow.once('ready-to-show', () => {
        this.mainWindow?.show();
      });

      this.mainWindow.on('closed', () => {
        this.mainWindow = null;
      });

      // TEMPORARY diagnostics — remove once production loading is verified
      this.mainWindow.webContents.on('did-fail-load', (_event, code, description, url) => {
        this.logger.error('BrowserWindow', `did-fail-load: ${code} ${description} ${url}`);
      });
      this.mainWindow.webContents.on('render-process-gone', (_event, details) => {
        this.logger.error('BrowserWindow', `render-process-gone: ${JSON.stringify(details)}`);
      });

      this.logger.info(SOURCE, 'Main window created');
      return this.mainWindow;
    } catch (error) {
      this.logger.error(SOURCE, 'Failed to create main window', error);
      throw new AppError(ERROR_CODES.WINDOW_CREATION_FAILED, 'Failed to create main window');
    }
  }

  /**
   * Create the overlay window.
   */
  createOverlayWindow(): BrowserWindow {
    if (this.overlayWindow) {
      this.logger.warn(SOURCE, 'Overlay window already exists');
      return this.overlayWindow;
    }

    try {
      const { width: screenWidth, height: screenHeight } = screen.getPrimaryDisplay().workAreaSize;

      this.overlayWindow = new BrowserWindow({
        width: 420,
        height: 320,
        x: screenWidth - 470,
        y: screenHeight - 370,
        transparent: true,
        frame: false,
        alwaysOnTop: true,
        skipTaskbar: true,
        resizable: true,
        movable: true,
        focusable: false,
        hasShadow: false,
        webPreferences: {
          ...SECURE_WEB_PREFERENCES,
          preload: path.join(__dirname, 'preload.js'),
        },
      });

      this.overlayWindow.webContents.on('will-navigate', (event) => {
        event.preventDefault();
      });

      this.overlayWindow.webContents.setWindowOpenHandler(() => {
        return { action: 'deny' };
      });

      this.overlayWindow.on('closed', () => {
        this.overlayWindow = null;
      });

      // TEMPORARY diagnostics — remove once production loading is verified
      this.overlayWindow.webContents.on('did-fail-load', (_event, code, description, url) => {
        this.logger.error('BrowserWindow', `did-fail-load: ${code} ${description} ${url}`);
      });
      this.overlayWindow.webContents.on('render-process-gone', (_event, details) => {
        this.logger.error('BrowserWindow', `render-process-gone: ${JSON.stringify(details)}`);
      });

      this.logger.info(SOURCE, 'Overlay window created');
      return this.overlayWindow;
    } catch (error) {
      this.logger.error(SOURCE, 'Failed to create overlay window', error);
      throw new AppError(ERROR_CODES.WINDOW_CREATION_FAILED, 'Failed to create overlay window');
    }
  }

  getMainWindow(): BrowserWindow | null {
    return this.mainWindow;
  }

  getOverlayWindow(): BrowserWindow | null {
    return this.overlayWindow;
  }

  toggleOverlay(): void {
    if (!this.overlayWindow) return;
    if (this.overlayWindow.isVisible()) {
      this.overlayWindow.hide();
    } else {
      this.overlayWindow.show();
    }
  }

  destroyAll(): void {
    if (this.overlayWindow && !this.overlayWindow.isDestroyed()) {
      this.overlayWindow.destroy();
      this.overlayWindow = null;
    }
    if (this.mainWindow && !this.mainWindow.isDestroyed()) {
      this.mainWindow.destroy();
      this.mainWindow = null;
    }
    this.logger.info(SOURCE, 'All windows destroyed');
  }
}
