import React, { createContext, useContext, useState, useCallback } from 'react';

const STORAGE_KEY = 'wl_config';

export interface Config {
  jiraBaseUrl: string;
  jiraEmail: string;
  jiraToken: string;
  githubBaseUrl: string;
  githubToken: string;
  openaiKey: string;
}

interface ConfigContextValue {
  config: Config;
  isConfigured: boolean;
  saveConfig: (data: Partial<Config>) => void;
  clearConfig: () => void;
}

const defaultConfig: Config = {
  jiraBaseUrl: '',
  jiraEmail: '',
  jiraToken: '',
  githubBaseUrl: '',
  githubToken: '',
  openaiKey: '',
};

function loadFromStorage(): Config {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? { ...defaultConfig, ...JSON.parse(raw) } : defaultConfig;
  } catch {
    return defaultConfig;
  }
}

const ConfigContext = createContext<ConfigContextValue | null>(null);

export function ConfigProvider({ children }: { children: React.ReactNode }) {
  const [config, setConfig] = useState<Config>(loadFromStorage);

  const isConfigured = Boolean(
    config.jiraBaseUrl &&
      config.jiraEmail &&
      config.jiraToken &&
      config.githubBaseUrl &&
      config.githubToken &&
      config.openaiKey
  );

  const saveConfig = useCallback((data: Partial<Config>) => {
    const next = { ...defaultConfig, ...data };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    setConfig(next);
  }, []);

  const clearConfig = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setConfig(defaultConfig);
  }, []);

  return (
    <ConfigContext.Provider value={{ config, isConfigured, saveConfig, clearConfig }}>
      {children}
    </ConfigContext.Provider>
  );
}

export function useConfig(): ConfigContextValue {
  const ctx = useContext(ConfigContext);
  if (!ctx) throw new Error('useConfig must be used within ConfigProvider');
  return ctx;
}
