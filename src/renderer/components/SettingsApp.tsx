/**
 * Settings Application Component.
 *
 * Main window UI for configuring Project Relay.
 * Provider setup, model selection, hotkeys, overlay, and diagnostics.
 */

import { useState, useEffect, useCallback } from 'react';
import { relay } from '../lib/ipc-client';
import type { AppConfig } from '../../shared/types/config.types';

type SettingsTab = 'providers' | 'hotkeys' | 'overlay' | 'diagnostics';

export function SettingsApp(): React.JSX.Element {
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [activeTab, setActiveTab] = useState<SettingsTab>('providers');
  const [status, setStatus] = useState<string>('Loading...');
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  useEffect(() => {
    async function loadConfig(): Promise<void> {
      try {
        const response = (await relay.config.get()) as { success: boolean; data?: AppConfig };
        if (response.success && response.data) {
          setConfig(response.data);

          // First-run detection: if no provider is enabled, redirect to onboarding
          const hasEnabledProvider = response.data.providers.some(
            (p: { enabled: boolean }) => p.enabled,
          );
          if (!hasEnabledProvider) {
            window.location.hash = '#/onboarding';
            return;
          }

          setStatus('Ready');
        } else {
          // No config found — redirect to onboarding
          window.location.hash = '#/onboarding';
        }
      } catch (err) {
        setStatus(`Error: ${String(err)}`);
      }
    }
    loadConfig();
  }, []);

  const saveConfig = useCallback(async (updated: AppConfig) => {
    try {
      const response = (await relay.config.set(updated)) as { success: boolean };
      if (response.success) {
        setConfig(updated);
        setSaveMessage('Settings saved');
        setTimeout(() => setSaveMessage(null), 3000);
      } else {
        setSaveMessage('Failed to save');
        setTimeout(() => setSaveMessage(null), 3000);
      }
    } catch (err) {
      setSaveMessage(`Error: ${String(err)}`);
    }
  }, []);

  if (!config) {
    return (
      <div style={styles.container}>
        <h1 style={styles.title}>Project Relay</h1>
        <p style={styles.status}>{status}</p>
      </div>
    );
  }

  return (
    <div style={styles.container}>
      <header style={styles.header}>
        <h1 style={styles.title}>Project Relay</h1>
        <span style={styles.version}>v{config.version}</span>
      </header>

      <nav style={styles.tabs}>
        {(['providers', 'hotkeys', 'overlay', 'diagnostics'] as SettingsTab[]).map((tab) => (
          <button
            key={tab}
            style={{
              ...styles.tab,
              ...(activeTab === tab ? styles.tabActive : {}),
            }}
            onClick={() => setActiveTab(tab)}
          >
            {tab.charAt(0).toUpperCase() + tab.slice(1)}
          </button>
        ))}
      </nav>

      <main style={styles.content}>
        {activeTab === 'providers' && <ProviderSettings config={config} onSave={saveConfig} />}
        {activeTab === 'hotkeys' && <HotkeySettings config={config} onSave={saveConfig} />}
        {activeTab === 'overlay' && <OverlaySettings config={config} onSave={saveConfig} />}
        {activeTab === 'diagnostics' && <DiagnosticsPanel />}
      </main>

      {saveMessage && <div style={styles.toast}>{saveMessage}</div>}
    </div>
  );
}

// ─── Provider Settings ────────────────────────────────────────

function ProviderSettings({
  config,
  onSave,
}: {
  config: AppConfig;
  onSave: (c: AppConfig) => void;
}): React.JSX.Element {
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<string | null>(null);
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [apiKeyStatus, setApiKeyStatus] = useState<string | null>(null);

  const enabledProvider = config.providers.find((p) => p.enabled);

  // Check if API key exists for the currently active provider
  useEffect(() => {
    setApiKeyInput('');
    async function checkApiKey(): Promise<void> {
      if (!enabledProvider) {
        setApiKeyStatus(null);
        return;
      }
      try {
        const response = (await relay.config.getSecret(enabledProvider.apiKeyRef)) as {
          success: boolean;
          data?: boolean;
        };
        setApiKeyStatus(response.success && response.data ? 'Configured' : 'Not set');
      } catch {
        setApiKeyStatus('Unknown');
      }
    }
    checkApiKey();
  }, [enabledProvider?.name]);

  const handleTestConnection = async (): Promise<void> => {
    setTesting(true);
    setTestResult(null);
    try {
      const response = (await relay.provider.testConnection()) as {
        success: boolean;
        data?: { connected: boolean; model?: string; error?: string };
      };
      if (response.success && response.data?.connected) {
        setTestResult(`✓ Connected${response.data.model ? ` (${response.data.model})` : ''}`);
      } else {
        setTestResult(`✗ Failed: ${response.data?.error ?? 'Unknown error'}`);
      }
    } catch {
      setTestResult('✗ Connection failed');
    } finally {
      setTesting(false);
    }
  };

  const saveApiKey = async (): Promise<void> => {
    if (!enabledProvider || !apiKeyInput.trim()) return;
    try {
      await relay.config.setSecret(enabledProvider.apiKeyRef, apiKeyInput.trim());
      setApiKeyInput('');
      // Re-check actual stored state instead of assuming success
      const check = (await relay.config.getSecret(enabledProvider.apiKeyRef)) as {
        success: boolean;
        data?: boolean;
      };
      setApiKeyStatus(check.success && check.data ? 'Configured' : 'Save failed');
    } catch {
      setApiKeyStatus('Save failed');
    }
  };

  return (
    <div>
      <h2 style={styles.sectionTitle}>Provider Configuration</h2>

      <div style={styles.field}>
        <label style={styles.label}>Active Provider</label>
        <select
          style={styles.select}
          value={enabledProvider?.name ?? ''}
          onChange={(e) => {
            const updated = config.providers.map((p) => ({
              ...p,
              enabled: p.name === e.target.value,
            }));
            onSave({ ...config, providers: updated });
          }}
        >
          {config.providers.map((p) => (
            <option key={p.name} value={p.name}>
              {p.name}
            </option>
          ))}
        </select>
      </div>

      {enabledProvider && (
        <>
          <div style={styles.field}>
            <label style={styles.label}>Endpoint</label>
            <input
              style={styles.input}
              value={enabledProvider.endpoint}
              onChange={(e) => {
                const updated = config.providers.map((p) =>
                  p.name === enabledProvider.name ? { ...p, endpoint: e.target.value } : p,
                );
                onSave({ ...config, providers: updated });
              }}
            />
          </div>

          <div style={styles.field}>
            <label style={styles.label}>Model</label>
            <input
              style={styles.input}
              value={enabledProvider.model}
              onChange={(e) => {
                const updated = config.providers.map((p) =>
                  p.name === enabledProvider.name ? { ...p, model: e.target.value } : p,
                );
                onSave({ ...config, providers: updated });
              }}
            />
          </div>

          <div style={styles.field}>
            <label style={styles.label}>API Key</label>
            <input
              style={styles.input}
              type="password"
              placeholder={
                apiKeyStatus === 'Configured'
                  ? '•••••••• (API key configured)'
                  : 'Enter new API key'
              }
              value={apiKeyInput}
              onChange={(e) => setApiKeyInput(e.target.value)}
            />
          </div>
          <div style={styles.field}>
            <label style={styles.label} />
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <button style={styles.button} onClick={saveApiKey} disabled={!apiKeyInput.trim()}>
                Save API Key
              </button>
              <span style={styles.testResult}>{apiKeyStatus}</span>
            </div>
          </div>

          <button style={styles.button} onClick={handleTestConnection} disabled={testing}>
            {testing ? 'Testing...' : 'Test Connection'}
          </button>
          {testResult && <p style={styles.testResult}>{testResult}</p>}
        </>
      )}
    </div>
  );
}

// ─── Hotkey Settings ──────────────────────────────────────────

function HotkeySettings({
  config,
  onSave,
}: {
  config: AppConfig;
  onSave: (c: AppConfig) => void;
}): React.JSX.Element {
  const hotkeyEntries: Array<{ key: keyof typeof config.hotkeys; label: string }> = [
    { key: 'pushToTalk', label: 'Push to Talk' },
    { key: 'toggleOverlay', label: 'Toggle Overlay' },
    { key: 'startSession', label: 'Start Session' },
    { key: 'stopSession', label: 'Stop Session' },
    { key: 'captureScreenshot', label: 'Capture Screenshot' },
  ];

  return (
    <div>
      <h2 style={styles.sectionTitle}>Keyboard Shortcuts</h2>
      {hotkeyEntries.map(({ key, label }) => (
        <div key={key} style={styles.field}>
          <label style={styles.label}>{label}</label>
          <input
            style={styles.input}
            value={config.hotkeys[key] ?? ''}
            onChange={(e) => {
              onSave({ ...config, hotkeys: { ...config.hotkeys, [key]: e.target.value } });
            }}
          />
        </div>
      ))}
    </div>
  );
}

// ─── Overlay Settings ─────────────────────────────────────────

function OverlaySettings({
  config,
  onSave,
}: {
  config: AppConfig;
  onSave: (c: AppConfig) => void;
}): React.JSX.Element {
  return (
    <div>
      <h2 style={styles.sectionTitle}>Overlay Settings</h2>

      <div style={styles.field}>
        <label style={styles.label}>Opacity</label>
        <input
          type="range"
          min="0.1"
          max="1"
          step="0.05"
          value={config.overlay.opacity}
          onChange={(e) => {
            onSave({
              ...config,
              overlay: { ...config.overlay, opacity: parseFloat(e.target.value) },
            });
          }}
        />
        <span style={styles.value}>{Math.round(config.overlay.opacity * 100)}%</span>
      </div>

      <div style={styles.field}>
        <label style={styles.label}>Font Size</label>
        <input
          type="number"
          style={styles.input}
          value={config.overlay.fontSize}
          onChange={(e) => {
            onSave({
              ...config,
              overlay: { ...config.overlay, fontSize: parseInt(e.target.value) || 14 },
            });
          }}
        />
      </div>

      <div style={styles.field}>
        <label style={styles.label}>Always on Top</label>
        <input
          type="checkbox"
          checked={config.overlay.alwaysOnTop}
          onChange={(e) => {
            onSave({ ...config, overlay: { ...config.overlay, alwaysOnTop: e.target.checked } });
          }}
        />
      </div>

      <div style={styles.field}>
        <label style={styles.label}>Click Through</label>
        <input
          type="checkbox"
          checked={config.overlay.clickThrough}
          onChange={(e) => {
            onSave({ ...config, overlay: { ...config.overlay, clickThrough: e.target.checked } });
          }}
        />
      </div>
    </div>
  );
}

// ─── Diagnostics Panel ────────────────────────────────────────

function DiagnosticsPanel(): React.JSX.Element {
  const [diag, setDiag] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      // Use config:export as a proxy for diagnostics (returns full config)
      const configResponse = (await relay.config.get()) as { success: boolean; data?: AppConfig };
      const runtime = {
        configVersion: configResponse.data?.version ?? 0,
        providerCount: configResponse.data?.providers?.length ?? 0,
        activeProvider:
          configResponse.data?.providers?.find((p: { enabled: boolean }) => p.enabled)?.name ??
          'none',
      };
      setDiag(runtime);
    } catch {
      setDiag({ status: 'error' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  if (loading) return <p style={styles.status}>Loading diagnostics...</p>;
  if (!diag) return <p style={styles.status}>No diagnostics available</p>;

  return (
    <div>
      <h2 style={styles.sectionTitle}>Diagnostics</h2>
      <button style={styles.button} onClick={refresh}>
        Refresh
      </button>
      <pre style={styles.code}>{JSON.stringify(diag, null, 2)}</pre>
    </div>
  );
}

// ─── Styles ───────────────────────────────────────────────────

const styles: Record<string, React.CSSProperties> = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    height: '100vh',
    backgroundColor: '#1a1a1f',
    color: '#e0e0e0',
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '16px 24px',
    borderBottom: '1px solid rgba(255,255,255,0.05)',
  },
  title: {
    margin: 0,
    fontSize: '18px',
    fontWeight: 600,
  },
  version: {
    fontSize: '12px',
    color: '#666',
  },
  tabs: {
    display: 'flex',
    gap: '4px',
    padding: '12px 24px',
    borderBottom: '1px solid rgba(255,255,255,0.05)',
  },
  tab: {
    padding: '8px 16px',
    border: 'none',
    background: 'transparent',
    color: '#999',
    cursor: 'pointer',
    borderRadius: '6px',
    fontSize: '13px',
  },
  tabActive: {
    backgroundColor: 'rgba(74, 158, 255, 0.1)',
    color: '#4a9eff',
  },
  content: {
    flex: 1,
    overflowY: 'auto',
    padding: '24px',
  },
  sectionTitle: {
    fontSize: '15px',
    fontWeight: 600,
    marginBottom: '16px',
    marginTop: 0,
  },
  field: {
    marginBottom: '16px',
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
  },
  label: {
    fontSize: '13px',
    color: '#aaa',
    minWidth: '140px',
  },
  input: {
    flex: 1,
    padding: '8px 12px',
    border: '1px solid rgba(255,255,255,0.1)',
    borderRadius: '6px',
    backgroundColor: 'rgba(255,255,255,0.05)',
    color: '#e0e0e0',
    fontSize: '13px',
  },
  select: {
    flex: 1,
    padding: '8px 12px',
    border: '1px solid rgba(255,255,255,0.1)',
    borderRadius: '6px',
    backgroundColor: 'rgba(255,255,255,0.05)',
    color: '#e0e0e0',
    fontSize: '13px',
  },
  button: {
    padding: '8px 16px',
    border: '1px solid #4a9eff',
    borderRadius: '6px',
    backgroundColor: 'transparent',
    color: '#4a9eff',
    cursor: 'pointer',
    fontSize: '13px',
    marginTop: '8px',
  },
  testResult: {
    fontSize: '13px',
    marginTop: '4px',
  },
  value: {
    fontSize: '13px',
    color: '#999',
    minWidth: '40px',
  },
  status: {
    fontSize: '13px',
    color: '#999',
    padding: '24px',
  },
  toast: {
    position: 'fixed',
    bottom: '16px',
    right: '16px',
    padding: '8px 16px',
    backgroundColor: 'rgba(74, 158, 255, 0.9)',
    color: '#fff',
    borderRadius: '6px',
    fontSize: '13px',
    zIndex: 1000,
  },
  code: {
    padding: '12px',
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderRadius: '6px',
    fontSize: '12px',
    fontFamily: 'Consolas, Monaco, monospace',
    overflowX: 'auto',
  },
};
