import { useEffect, useState } from 'react';

const API = 'http://localhost:3001';

interface WorklogEntry {
  id?: string;
  issueKey: string;
  issueSummary: string;
  timeSpentSeconds: number;
  comment?: string;
  started: string;
}

function formatSeconds(s: number) {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

function formatTime(dateStr: string) {
  return new Date(dateStr).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' });
}

export default function WorklogHistory() {
  const [worklogs, setWorklogs] = useState<WorklogEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${API}/api/jira/my-worklogs?period=day`)
      .then((r) => r.json())
      .then((data: { worklogs?: WorklogEntry[] }) => {
        setWorklogs((data.worklogs || []).slice(0, 5));
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="bg-[#1a1d27] rounded-lg p-4">
        <div className="text-xs text-slate-500 animate-pulse">Cargando historial...</div>
      </div>
    );
  }

  if (worklogs.length === 0) {
    return (
      <div className="bg-[#1a1d27] rounded-lg p-4">
        <h3 className="text-sm font-medium text-slate-400 mb-2">Últimos registros hoy</h3>
        <p className="text-xs text-slate-600">No hay worklogs registrados hoy.</p>
      </div>
    );
  }

  return (
    <div className="bg-[#1a1d27] rounded-lg p-4">
      <h3 className="text-sm font-medium text-slate-400 mb-3">Últimos registros hoy</h3>
      <div className="space-y-2">
        {worklogs.map((wl, i) => (
          <div key={wl.id || i} className="flex items-start gap-3 py-2 border-b border-slate-800 last:border-0">
            <span className="font-mono text-xs text-indigo-400 w-20 flex-shrink-0 pt-0.5">{wl.issueKey}</span>
            <div className="flex-1 min-w-0">
              <div className="text-xs text-slate-300 truncate">{wl.issueSummary}</div>
              {wl.comment && (
                <div className="text-xs text-slate-600 truncate mt-0.5">
                  {wl.comment.substring(0, 60)}{wl.comment.length > 60 ? '...' : ''}
                </div>
              )}
            </div>
            <div className="flex-shrink-0 text-right">
              <div className="text-xs font-mono text-green-400">{formatSeconds(wl.timeSpentSeconds)}</div>
              <div className="text-xs text-slate-600">{formatTime(wl.started)}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
