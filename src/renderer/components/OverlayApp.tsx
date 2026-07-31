/**
 * Overlay Application Component.
 *
 * The main React component for the overlay window.
 * Renders the streaming response, transcription, and status bar.
 * Subscribes to IPC events from the main process.
 */

import { useEffect } from 'react';
import { useOverlayStore, useOverlayActions } from '../stores/overlay.store';
import { useSessionActions } from '../stores/session.store';
import { relay } from '../lib/ipc-client';
import { StreamingText } from './StreamingText';
import { TranscriptionDisplay } from './TranscriptionDisplay';
import { StatusBar } from './StatusBar';

export function OverlayApp(): React.JSX.Element {
  const isVisible = useOverlayStore((s) => s.isVisible);
  const overlayActions = useOverlayActions();
  const sessionActions = useSessionActions();

  // The overlay body must be transparent so an idle (hidden-content) overlay is
  // fully see-through instead of showing the global theme background (#1a1a2e).
  // The container paints its own dark background when a session is active.
  // Scoped to this component — it only mounts in the overlay window (#/overlay).
  useEffect(() => {
    const originalBg = document.body.style.backgroundColor;
    document.body.style.backgroundColor = 'transparent';
    return () => {
      document.body.style.backgroundColor = originalBg;
    };
  }, []);

  // Subscribe to IPC events from main process
  useEffect(() => {
    const unsubscribers: (() => void)[] = [];

    // State changes
    unsubscribers.push(
      relay.on('session:state-changed', (_event, payload) => {
        const { state } = payload as { state: string };
        overlayActions.setOverlayState(state as never);
        overlayActions.setVisible(state !== 'hidden');
      }),
    );

    // Transcript updates
    unsubscribers.push(
      relay.on('transcript:updated', (_event, payload) => {
        const { segment } = payload as { segment: { text: string } };
        overlayActions.setTranscription(segment.text);
      }),
    );

    // Response streaming
    unsubscribers.push(
      relay.on('response:chunk', (_event, payload) => {
        const { chunk } = payload as { chunk: { type: string; content?: string } };
        if (chunk.type === 'token' && chunk.content) {
          overlayActions.appendResponse(chunk.content);
          overlayActions.setStreamingStatus('streaming');
        }
      }),
    );

    // Response complete
    unsubscribers.push(
      relay.on('response:complete', () => {
        overlayActions.setStreamingStatus('complete');
      }),
    );

    // Response error
    unsubscribers.push(
      relay.on('response:error', (_event, payload) => {
        const { error } = payload as { error: string };
        overlayActions.setError(error);
      }),
    );

    return () => {
      unsubscribers.forEach((unsub) => unsub());
    };
  }, [overlayActions, sessionActions]);

  // Don't render if not visible
  if (!isVisible) {
    return <div style={styles.hidden} />;
  }

  return (
    <div style={styles.container}>
      <TranscriptionDisplay />
      <StreamingText />
      <StatusBar />
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    height: '100vh',
    width: '100vw',
    backgroundColor: 'rgba(20, 20, 25, 0.92)',
    borderRadius: '12px',
    overflow: 'hidden',
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    color: '#e0e0e0',
    backdropFilter: 'blur(12px)',
  },
  hidden: {
    display: 'none',
  },
};
