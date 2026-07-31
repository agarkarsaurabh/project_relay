/**
 * Root Application Component.
 *
 * Main window entry point. Shows settings and configuration.
 * All business logic lives in the main process.
 */

import { SettingsApp } from './components/SettingsApp';

export function App(): React.JSX.Element {
  return <SettingsApp />;
}
