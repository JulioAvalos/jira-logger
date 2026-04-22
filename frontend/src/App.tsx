import { useState } from 'react';
import { useConfig } from './context/ConfigContext.tsx';
import Layout from './components/Layout.tsx';
import Settings from './components/Settings.tsx';

export default function App() {
  const { isConfigured } = useConfig();
  const [view, setView] = useState('worklog');
  const [showSettings, setShowSettings] = useState(false);

  if (!isConfigured || showSettings) {
    return <Settings onDone={() => setShowSettings(false)} />;
  }

  return (
    <Layout
      view={view}
      onViewChange={setView}
      onSettingsClick={() => setShowSettings(true)}
    />
  );
}
