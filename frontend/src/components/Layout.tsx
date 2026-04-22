import { useEffect, useState } from 'react';
import WorklogForm from './WorklogForm.tsx';
import HoursDashboard from './HoursDashboard.tsx';
import WorklogHistory from './WorklogHistory.tsx';

const API = 'http://localhost:3001';

interface ServiceStatus {
  ok: boolean;
  user?: string;
  error?: string;
}

interface HealthData {
  jira: ServiceStatus | null;
  github: ServiceStatus | null;
  openai: ServiceStatus | null;
}

interface LayoutProps {
  view: string;
  onViewChange: (view: string) => void;
  onSettingsClick: () => void;
}

function StatusDot({ ok }: { ok: boolean | null | undefined }) {
  return (
    <span
      className={`inline-block w-2 h-2 rounded-full ${ok === true ? 'bg-green-500' : ok === false ? 'bg-red-500' : 'bg-gray-600'}`}
    />
  );
}

export default function Layout({ view, onViewChange, onSettingsClick }: LayoutProps) {
  const [health, setHealth] = useState<HealthData>({ jira: null, github: null, openai: null });
  const [worklogTick, setWorklogTick] = useState(0);

  useEffect(() => {
    fetch(`${API}/api/health`)
      .then((r) => r.json())
      .then((data: HealthData) => setHealth(data))
      .catch(() => {});
  }, []);

  function handleWorklogCreated() {
    setWorklogTick((t) => t + 1);
  }

  return (
    <div className="flex h-screen bg-[#0f1117] text-slate-200">
      {/* Sidebar */}
      <aside className="w-[280px] flex-shrink-0 bg-[#1a1d27] flex flex-col border-r border-slate-800">
        <div className="p-5 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded bg-indigo-500 flex items-center justify-center text-white font-bold text-sm">
              W
            </div>
            <div>
              <div className="font-semibold text-sm text-white">Worklog Assistant</div>
              <div className="text-xs text-slate-500">Jira + AI</div>
            </div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          <button
            onClick={() => onViewChange('worklog')}
            className={`w-full text-left px-3 py-2 rounded text-sm font-medium flex items-center gap-2 transition-colors ${
              view === 'worklog'
                ? 'bg-indigo-500/20 text-indigo-400 border border-indigo-500/30'
                : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
            }`}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Registrar Horas
          </button>
          <button
            onClick={() => onViewChange('dashboard')}
            className={`w-full text-left px-3 py-2 rounded text-sm font-medium flex items-center gap-2 transition-colors ${
              view === 'dashboard'
                ? 'bg-indigo-500/20 text-indigo-400 border border-indigo-500/30'
                : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
            }`}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
            </svg>
            Dashboard
          </button>
        </nav>

        <div className="p-4 border-t border-slate-800 space-y-2">
          <div className="text-xs text-slate-500 uppercase tracking-wider mb-2">Conexiones</div>
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <StatusDot ok={health.jira?.ok} />
            <span>Jira</span>
            {health.jira?.ok && <span className="text-slate-600 ml-auto truncate max-w-[120px]">{health.jira.user}</span>}
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <StatusDot ok={health.github?.ok} />
            <span>GitHub</span>
            {health.github?.ok && <span className="text-slate-600 ml-auto">@{health.github.user}</span>}
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <StatusDot ok={health.openai?.ok} />
            <span>OpenAI</span>
          </div>
          <button
            onClick={onSettingsClick}
            className="mt-3 w-full flex items-center gap-2 px-3 py-2 rounded text-xs text-slate-400 hover:bg-slate-800 hover:text-slate-200 transition-colors"
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            Configuración
          </button>
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 overflow-y-auto">
        {view === 'worklog' ? (
          <WorklogForm onWorklogCreated={handleWorklogCreated} />
        ) : (
          <div className="p-6 space-y-6">
            <h1 className="text-xl font-semibold text-white">Dashboard de Horas</h1>
            <HoursDashboard key={worklogTick} />
            <WorklogHistory key={`h-${worklogTick}`} />
          </div>
        )}
      </main>
    </div>
  );
}
