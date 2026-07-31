/**
 * Status Bar Component.
 *
 * Displays provider, model, session state, and send mode.
 * Minimal and non-intrusive.
 */

import { useOverlayStore, useOverlayState } from '../stores/overlay.store';

export function StatusBar(): React.JSX.Element {
  const overlayState = useOverlayState();
  const providerName = useOverlayStore((s) => s.providerName);
  const modelName = useOverlayStore((s) => s.modelName);

  return (
    <div style={styles.container}>
      <span style={styles.indicator}>{getStateIndicator(overlayState)}</span>
      {providerName && <span style={styles.label}>{providerName}</span>}
      {modelName && <span style={styles.model}>{modelName}</span>}
    </div>
  );
}

function getStateIndicator(state: string): string {
  switch (state) {
    case 'listening':
      return '🎤';
    case 'transcribing':
      return '⏳';
    case 'thinking':
      return '💭';
    case 'streaming':
      return '⚡';
    case 'completed':
      return '✅';
    case 'error':
      return '❌';
    default:
      return '○';
  }
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    padding: '4px 12px',
    fontSize: '11px',
    color: '#999',
    borderTop: '1px solid rgba(255,255,255,0.05)',
    userSelect: 'none',
  },
  indicator: {
    fontSize: '10px',
  },
  label: {
    color: '#aaa',
  },
  model: {
    color: '#777',
    fontSize: '10px',
  },
};
