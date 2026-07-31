/**
 * Transcription Display Component.
 *
 * Shows the current user's speech transcription in the overlay.
 * Displays while listening or transcribing, fades when complete.
 */

import { useOverlayStore, useOverlayState } from '../stores/overlay.store';

export function TranscriptionDisplay(): React.JSX.Element | null {
  const overlayState = useOverlayState();
  const transcriptionText = useOverlayStore((s) => s.transcriptionText);

  // Only show during active transcription phases
  if (overlayState !== 'listening' && overlayState !== 'transcribing') {
    return null;
  }

  if (!transcriptionText) {
    return null;
  }

  return (
    <div style={styles.container}>
      <div style={styles.text}>{transcriptionText}</div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    padding: '12px 16px',
    borderBottom: '1px solid rgba(255,255,255,0.05)',
  },
  text: {
    fontSize: '13px',
    lineHeight: '1.5',
    color: '#999',
    fontStyle: 'italic',
  },
};
