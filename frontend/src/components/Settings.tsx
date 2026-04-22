import React, { useState } from 'react';
import { useConfig, Config } from '../context/ConfigContext.tsx';

const API = 'http://localhost:3001';

interface ServiceStatus {
  ok: boolean;
  user?: string;
  error?: string;
}

type ServiceKey = 'jira' | 'github' | 'openai';

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="bg-[#1a1d27] rounded-lg p-5 space-y-4">
      <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">{title}</h2>
      {children}
    </div>
  );
}

interface FieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  hint?: string;
}

function Field({ label, hint, ...props }: FieldProps) {
  return (
    <div className="space-y-1">
      <label className="block text-xs font-medium text-slate-400">{label}</label>
      <input
        className="w-full bg-[#0f1117] border border-slate-700 rounded px-3 py-2 text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 font-mono"
        {...props}
      />
      {hint && <p className="text-xs text-slate-600">{hint}</p>}
    </div>
  );
}

function ConnectionBadge({ status }: { status: ServiceStatus | null }) {
  if (!status) return null;
  if (status.ok) {
    return (
      <span className="inline-flex items-center gap-1 text-xs text-green-400 bg-green-400/10 px-2 py-1 rounded">
        <span>✓</span> Conectado{status.user ? ` — ${status.user}` : ''}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs text-red-400 bg-red-400/10 px-2 py-1 rounded">
      <span>✗</span> Error: {status.error || 'Fallo de conexión'}
    </span>
  );
}

interface HealthResponse {
  jira?: ServiceStatus;
  github?: ServiceStatus;
  openai?: ServiceStatus;
}

export default function Settings({ onDone }: { onDone?: () => void }) {
  const { config, saveConfig, isConfigured } = useConfig();
  const [form, setForm] = useState<Config>({ ...config });
  const [testing, setTesting] = useState<Record<ServiceKey, boolean>>({ jira: false, github: false, openai: false });
  const [statuses, setStatuses] = useState<Record<ServiceKey, ServiceStatus | null>>({ jira: null, github: null, openai: null });
  const [saving, setSaving] = useState(false);

  function update(key: keyof Config, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function testConnection(service: ServiceKey) {
    setTesting((t) => ({ ...t, [service]: true }));
    setStatuses((s) => ({ ...s, [service]: null }));

    try {
      const res = await fetch(`${API}/api/health`);
      const data: HealthResponse = await res.json();
      setStatuses((s) => ({ ...s, [service]: data[service] ?? null }));
    } catch {
      setStatuses((s) => ({ ...s, [service]: { ok: false, error: 'No se pudo conectar al backend' } }));
    } finally {
      setTesting((t) => ({ ...t, [service]: false }));
    }
  }

  function handleSave() {
    setSaving(true);
    saveConfig(form);
    setTimeout(() => {
      setSaving(false);
      if (onDone) onDone();
    }, 300);
  }

  return (
    <div className="min-h-screen bg-[#0f1117] flex flex-col items-center py-10 px-4">
      <div className="w-full max-w-xl space-y-5">
        <div className="text-center">
          <div className="w-10 h-10 rounded-lg bg-indigo-500 flex items-center justify-center text-white font-bold text-lg mx-auto mb-3">
            W
          </div>
          <h1 className="text-xl font-semibold text-white">Jira Worklog Assistant</h1>
          <p className="text-sm text-slate-500 mt-1">Configura tus credenciales para empezar</p>
        </div>

        {/* Jira */}
        <Section title="Jira">
          <Field
            label="URL Base de Jira"
            placeholder="https://jira.tuempresa.com"
            value={form.jiraBaseUrl}
            onChange={(e) => update('jiraBaseUrl', e.target.value)}
            hint="Cloud: https://tuempresa.atlassian.net  |  On-premise: https://jira.empresa.com"
          />
          <Field
            label="Email"
            type="email"
            placeholder="usuario@empresa.com"
            value={form.jiraEmail}
            onChange={(e) => update('jiraEmail', e.target.value)}
          />
          <Field
            label="API Token"
            type="password"
            placeholder="Token de API de Jira"
            value={form.jiraToken}
            onChange={(e) => update('jiraToken', e.target.value)}
            hint="Profile → Manage account → Security → API tokens"
          />
          <div className="flex items-center gap-3">
            <button
              onClick={() => testConnection('jira')}
              disabled={testing.jira}
              className="text-xs px-3 py-1.5 rounded bg-slate-700 hover:bg-slate-600 text-slate-300 disabled:opacity-50 transition-colors"
            >
              {testing.jira ? 'Probando...' : 'Probar conexión'}
            </button>
            <ConnectionBadge status={statuses.jira} />
          </div>
        </Section>

        {/* GitHub */}
        <Section title="GitHub">
          <Field
            label="URL Base de GitHub API"
            placeholder="https://github.tuempresa.com/api/v3"
            value={form.githubBaseUrl}
            onChange={(e) => update('githubBaseUrl', e.target.value)}
            hint="Cloud: https://api.github.com  |  Enterprise: https://github.empresa.com/api/v3"
          />
          <Field
            label="Personal Access Token"
            type="password"
            placeholder="ghp_..."
            value={form.githubToken}
            onChange={(e) => update('githubToken', e.target.value)}
            hint="Settings → Developer settings → Personal access tokens  |  Scopes: repo, read:user"
          />
          <div className="flex items-center gap-3">
            <button
              onClick={() => testConnection('github')}
              disabled={testing.github}
              className="text-xs px-3 py-1.5 rounded bg-slate-700 hover:bg-slate-600 text-slate-300 disabled:opacity-50 transition-colors"
            >
              {testing.github ? 'Probando...' : 'Probar conexión'}
            </button>
            <ConnectionBadge status={statuses.github} />
          </div>
        </Section>

        {/* OpenAI */}
        <Section title="OpenAI">
          <Field
            label="API Key"
            type="password"
            placeholder="sk-..."
            value={form.openaiKey}
            onChange={(e) => update('openaiKey', e.target.value)}
            hint="platform.openai.com → API keys → Create new secret key"
          />
          <div className="flex items-center gap-3">
            <button
              onClick={() => testConnection('openai')}
              disabled={testing.openai}
              className="text-xs px-3 py-1.5 rounded bg-slate-700 hover:bg-slate-600 text-slate-300 disabled:opacity-50 transition-colors"
            >
              {testing.openai ? 'Probando...' : 'Probar conexión'}
            </button>
            <ConnectionBadge status={statuses.openai} />
          </div>
        </Section>

        <div className="flex gap-3">
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex-1 py-2.5 rounded bg-indigo-500 hover:bg-indigo-600 text-white font-medium text-sm disabled:opacity-60 transition-colors"
          >
            {saving ? 'Guardando...' : 'Guardar configuración'}
          </button>
          {isConfigured && onDone && (
            <button
              onClick={onDone}
              className="px-4 py-2.5 rounded bg-slate-700 hover:bg-slate-600 text-slate-300 text-sm transition-colors"
            >
              Cancelar
            </button>
          )}
        </div>

        <p className="text-xs text-slate-600 text-center">
          La configuración se guarda localmente en tu navegador. Nunca se envía a servidores externos.
        </p>
      </div>
    </div>
  );
}
