/**
 * Onboarding Application Component.
 *
 * First-run experience that guides the user through initial setup.
 * Only shown when no provider is configured.
 */

import { useState, useCallback, useEffect } from 'react';
import { relay } from '../lib/ipc-client';
import type { AppConfig } from '../../shared/types/config.types';

type OnboardingStep = 'welcome' | 'provider' | 'apikey' | 'model' | 'test' | 'complete';

export function OnboardingApp(): React.JSX.Element {
  const [step, setStep] = useState<OnboardingStep>('welcome');
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [selectedProviderName, setSelectedProviderName] = useState<string>('');
  const [apiKey, setApiKey] = useState('');
  const [selectedModel, setSelectedModel] = useState('');
  const [testResult, setTestResult] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load config on mount to get provider definitions (single source of truth)
  useEffect(() => {
    async function loadConfig(): Promise<void> {
      try {
        const response = (await relay.config.get()) as { success: boolean; data?: AppConfig };
        if (response.success && response.data) {
          setConfig(response.data);
        }
      } catch (err) {
        setError(`Failed to load configuration: ${String(err)}`);
      }
    }
    loadConfig();
  }, []);

  // Get the currently selected provider config
  const selectedProvider = config?.providers.find((p) => p.name === selectedProviderName) ?? null;

  const nextStep = useCallback((next: OnboardingStep) => {
    setStep(next);
    setError(null);
  }, []);

  const handleComplete = useCallback(async () => {
    if (!config || !selectedProvider) {
      setError('Configuration not loaded');
      return;
    }

    try {
      // Set API key using the provider's apiKeyRef from config
      await relay.config.setSecret(selectedProvider.apiKeyRef, apiKey);

      // Update provider - use internal name from config
      const updatedProviders = config.providers.map((p) => ({
        ...p,
        enabled: p.name === selectedProvider.name,
      }));

      // Save config
      await relay.config.set({ ...config, providers: updatedProviders } as never);

      nextStep('complete');
    } catch (err) {
      setError(`Failed to save: ${String(err)}`);
    }
  }, [config, selectedProvider, apiKey, nextStep]);

  return (
    <div style={styles.container}>
      {step === 'welcome' && (
        <div style={styles.card}>
          <h1 style={styles.title}>Welcome to Project Relay</h1>
          <p style={styles.subtitle}>Let's get you set up in a few steps.</p>
          <button style={styles.primaryButton} onClick={() => nextStep('provider')}>
            Get Started
          </button>
        </div>
      )}

      {step === 'provider' && (
        <div style={styles.card}>
          <h2 style={styles.sectionTitle}>Choose a Provider</h2>
          <div style={styles.providerList}>
            {config?.providers.map((p) => (
              <button
                key={p.name}
                style={{
                  ...styles.providerCard,
                  ...(selectedProviderName === p.name ? styles.providerCardActive : {}),
                }}
                onClick={() => {
                  setSelectedProviderName(p.name);
                  nextStep('apikey');
                }}
              >
                <strong>{p.name}</strong>
              </button>
            ))}
          </div>
        </div>
      )}

      {step === 'apikey' && (
        <div style={styles.card}>
          <h2 style={styles.sectionTitle}>Enter API Key</h2>
          <p style={styles.hint}>
            Your {selectedProvider?.name ?? 'provider'} API key. Stored securely in Windows
            Credential Manager.
          </p>
          <input
            style={styles.input}
            type="password"
            placeholder="sk-..."
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            autoFocus
          />
          {error && <p style={styles.error}>{error}</p>}
          <div style={styles.buttonRow}>
            <button style={styles.secondaryButton} onClick={() => nextStep('provider')}>
              Back
            </button>
            <button
              style={styles.primaryButton}
              disabled={!apiKey.trim()}
              onClick={() => nextStep('model')}
            >
              Next
            </button>
          </div>
        </div>
      )}

      {step === 'model' && (
        <div style={styles.card}>
          <h2 style={styles.sectionTitle}>Select Model</h2>
          <input
            style={styles.input}
            placeholder="Model name (e.g. gpt-4o)"
            value={selectedModel}
            onChange={(e) => setSelectedModel(e.target.value)}
            autoFocus
          />
          <div style={styles.buttonRow}>
            <button style={styles.secondaryButton} onClick={() => nextStep('apikey')}>
              Back
            </button>
            <button
              style={styles.primaryButton}
              disabled={!selectedModel.trim()}
              onClick={() => nextStep('test')}
            >
              Test Connection
            </button>
          </div>
        </div>
      )}

      {step === 'test' && (
        <div style={styles.card}>
          <h2 style={styles.sectionTitle}>Test Connection</h2>
          <button
            style={styles.primaryButton}
            disabled={testing}
            onClick={async () => {
              setTesting(true);
              setTestResult(null);
              try {
                // Save API key before testing so provider can load it from SecretService
                if (selectedProvider && apiKey) {
                  await relay.config.setSecret(selectedProvider.apiKeyRef, apiKey);
                }
                const result = (await relay.provider.testConnection(selectedProvider?.name)) as {
                  success: boolean;
                  data?: { connected: boolean; error?: string };
                };
                if (result.success && result.data?.connected) {
                  setTestResult('✓ Connected successfully');
                } else {
                  setTestResult(`✗ ${result.data?.error ?? 'Connection failed'}`);
                }
              } catch {
                setTestResult('✗ Connection failed');
              } finally {
                setTesting(false);
              }
            }}
          >
            {testing ? 'Testing...' : 'Test Connection'}
          </button>
          {testResult && (
            <>
              <p style={styles.testResult}>{testResult}</p>
              <div style={styles.buttonRow}>
                <button style={styles.secondaryButton} onClick={() => nextStep('model')}>
                  Back
                </button>
                <button style={styles.primaryButton} onClick={handleComplete}>
                  Save & Finish
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {step === 'complete' && (
        <div style={styles.card}>
          <h1 style={styles.title}>✓ Setup Complete</h1>
          <p style={styles.subtitle}>Project Relay is ready. Press Ctrl+Shift+Space to start.</p>
          <button style={styles.primaryButton} onClick={() => (window.location.hash = '')}>
            Open Settings
          </button>
        </div>
      )}
    </div>
  );
}

// ─── Styles ───────────────────────────────────────────────────

const styles: Record<string, React.CSSProperties> = {
  container: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: '100vh',
    backgroundColor: '#1a1a1f',
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  },
  card: {
    maxWidth: '480px',
    width: '100%',
    padding: '48px',
    backgroundColor: '#222228',
    borderRadius: '16px',
    border: '1px solid rgba(255,255,255,0.05)',
  },
  title: {
    margin: '0 0 12px',
    fontSize: '24px',
    fontWeight: 600,
    color: '#e0e0e0',
    textAlign: 'center' as const,
  },
  subtitle: {
    margin: '0 0 32px',
    fontSize: '15px',
    color: '#999',
    textAlign: 'center' as const,
  },
  sectionTitle: {
    margin: '0 0 16px',
    fontSize: '18px',
    fontWeight: 600,
    color: '#e0e0e0',
  },
  hint: {
    margin: '0 0 16px',
    fontSize: '13px',
    color: '#999',
  },
  providerList: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '8px',
  },
  providerCard: {
    display: 'flex',
    flexDirection: 'column' as const,
    alignItems: 'flex-start',
    padding: '16px',
    border: '1px solid rgba(255,255,255,0.1)',
    borderRadius: '8px',
    backgroundColor: 'transparent',
    color: '#e0e0e0',
    cursor: 'pointer',
    textAlign: 'left' as const,
    fontSize: '14px',
    gap: '4px',
  },
  providerCardActive: {
    borderColor: '#4a9eff',
    backgroundColor: 'rgba(74, 158, 255, 0.1)',
  },
  providerDesc: {
    fontSize: '12px',
    color: '#999',
  },
  input: {
    width: '100%',
    padding: '12px',
    border: '1px solid rgba(255,255,255,0.1)',
    borderRadius: '8px',
    backgroundColor: 'rgba(255,255,255,0.05)',
    color: '#e0e0e0',
    fontSize: '14px',
    boxSizing: 'border-box' as const,
  },
  primaryButton: {
    padding: '12px 24px',
    border: 'none',
    borderRadius: '8px',
    backgroundColor: '#4a9eff',
    color: '#fff',
    fontSize: '14px',
    fontWeight: 500,
    cursor: 'pointer',
  },
  secondaryButton: {
    padding: '12px 24px',
    border: '1px solid rgba(255,255,255,0.1)',
    borderRadius: '8px',
    backgroundColor: 'transparent',
    color: '#999',
    fontSize: '14px',
    cursor: 'pointer',
  },
  buttonRow: {
    display: 'flex',
    gap: '8px',
    marginTop: '24px',
    justifyContent: 'flex-end',
  },
  error: {
    color: '#ff6b6b',
    fontSize: '13px',
    marginTop: '8px',
  },
  testResult: {
    fontSize: '14px',
    marginTop: '16px',
    color: '#e0e0e0',
  },
};
