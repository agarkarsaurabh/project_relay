/**
 * React Entry Point.
 *
 * Mounts the correct component based on the hash route:
 * - #/overlay → OverlayApp
 * - #/onboarding → OnboardingApp
 * - default → App (main window — settings)
 */

import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import { OverlayApp } from './components/OverlayApp';
import { OnboardingApp } from './components/OnboardingApp';
import './styles/globals.css';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Root element not found. Ensure index.html has a <div id="root">.');
}

/** Simple hash router — no React Router dependency needed */
function HashRouter(): React.JSX.Element {
  const [hash, setHash] = React.useState(window.location.hash);

  React.useEffect(() => {
    const onHashChange = () => setHash(window.location.hash);
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  if (hash === '#/overlay') {
    return <OverlayApp />;
  }

  if (hash === '#/onboarding') {
    return <OnboardingApp />;
  }

  return <App />;
}

ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>
    <HashRouter />
  </React.StrictMode>,
);
