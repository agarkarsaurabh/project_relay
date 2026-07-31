/**
 * Streaming Text Component.
 *
 * Renders AI response text as it streams in token by token.
 * Uses ReactMarkdown for markdown rendering.
 * Auto-scrolls as new content arrives.
 */

import { useEffect, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import { useOverlayStore } from '../stores/overlay.store';

export function StreamingText(): React.JSX.Element {
  const currentResponse = useOverlayStore((s) => s.currentResponse);
  const streamingStatus = useOverlayStore((s) => s.streamingStatus);
  const containerRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom as tokens arrive
  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  }, [currentResponse]);

  if (!currentResponse && streamingStatus === 'idle') {
    return (
      <div style={styles.empty}>
        <span style={styles.placeholder}>Listening...</span>
      </div>
    );
  }

  return (
    <div ref={containerRef} style={styles.container}>
      <div style={styles.content}>
        <ReactMarkdown>{currentResponse}</ReactMarkdown>
        {streamingStatus === 'streaming' && <span style={styles.cursor}>▌</span>}
      </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    flex: 1,
    overflowY: 'auto',
    padding: '16px',
    scrollBehavior: 'smooth',
  },
  content: {
    fontSize: '14px',
    lineHeight: '1.6',
    color: '#e0e0e0',
    whiteSpace: 'pre-wrap' as const,
    wordBreak: 'break-word' as const,
  },
  empty: {
    flex: 1,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '16px',
  },
  placeholder: {
    color: '#666',
    fontSize: '13px',
    fontStyle: 'italic',
  },
  cursor: {
    color: '#4a9eff',
    animation: 'blink 1s infinite',
  },
};
