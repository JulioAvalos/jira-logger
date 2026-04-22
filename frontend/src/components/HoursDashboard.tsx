import { useEffect, useState } from 'react';

const API = 'http://localhost:3001';

interface WorklogEntry {
  id?: string;
  issueKey: string;
  issueSummary: string;
  timeSpentSeconds: number;
}

interface PeriodData {
  totalSeconds: number;
  worklogs: WorklogEntry[];
  error?: string;
}

type Period = 'day' | 'week' | 'month';

interface DashboardData {
  day: PeriodData | null;
  week: PeriodData | null;
  month: PeriodData | null;
}

function formatSeconds(s: number) {
  if (!s) return '0h';
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

function ProgressBar({ value, max }: { value: number; max: number }) {
  const pct = max > 0 ? Math.min((value / max) * 100, 100) : 0;
  return (
    <div className="w-full bg-slate-800 rounded-full h-1.5 mt-2">
      <div
        className="h-1.5 rounded-full bg-indigo-500 transition-all"
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

interface PeriodCardProps {
  label: string;
  data: PeriodData | null;
  target: number;
  expanded: boolean;
  onToggle: () => void;
}

function PeriodCard({ label, data, target, expanded, onToggle }: PeriodCardProps) {
  return (
    <div
      className={`bg-[#1a1d27] rounded-lg p-4 cursor-pointer hover:bg-slate-800 transition-colors border ${
        expanded ? 'border-indigo-500/40' : 'border-slate-800'
      }`}
      onClick={onToggle}
    >
      <div className="text-xs text-slate-500 mb-1">{label}</div>
      {data === null ? (
        <div className="text-slate-500 text-sm animate-pulse">Cargando...</div>
      ) : data.error ? (
        <div className="text-red-400 text-xs">{data.error}</div>
      ) : (
        <>
          <div className="text-xl font-semibold font-mono text-white">
            {formatSeconds(data.totalSeconds)}
          </div>
          <ProgressBar value={data.totalSeconds} max={target} />
          <div className="text-xs text-slate-600 mt-1.5">
            {formatSeconds(data.totalSeconds)} / {formatSeconds(target)}
          </div>
        </>
      )}

      {expanded && data != null && (data.worklogs?.length ?? 0) > 0 && (
        <div className="mt-3 space-y-2 border-t border-slate-700 pt-3">
          {data.worklogs.map((wl, i) => (
            <div key={wl.id || i} className="flex items-start gap-2 text-xs">
              <span className="font-mono text-indigo-400 flex-shrink-0">{wl.issueKey}</span>
              <span className="text-slate-400 flex-1 truncate">{wl.issueSummary}</span>
              <span className="text-slate-500 flex-shrink-0">{formatSeconds(wl.timeSpentSeconds)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function HoursDashboard() {
  const [data, setData] = useState<DashboardData>({ day: null, week: null, month: null });
  const [expanded, setExpanded] = useState<Period | null>(null);

  useEffect(() => {
    (['day', 'week', 'month'] as Period[]).forEach((period) => {
      fetch(`${API}/api/jira/my-worklogs?period=${period}`)
        .then((r) => r.json())
        .then((d: PeriodData & { error?: string }) => {
          if (d.error) throw new Error(d.error);
          setData((prev) => ({ ...prev, [period]: d }));
        })
        .catch((e: Error) => setData((prev) => ({ ...prev, [period]: { totalSeconds: 0, worklogs: [], error: e.message } })));
    });
  }, []);

  function toggle(period: Period) {
    setExpanded((e) => (e === period ? null : period));
  }

  return (
    <div className="grid grid-cols-3 gap-4">
      <PeriodCard
        label="Hoy"
        data={data.day}
        target={8 * 3600}
        expanded={expanded === 'day'}
        onToggle={() => toggle('day')}
      />
      <PeriodCard
        label="Esta semana"
        data={data.week}
        target={40 * 3600}
        expanded={expanded === 'week'}
        onToggle={() => toggle('week')}
      />
      <PeriodCard
        label="Este mes"
        data={data.month}
        target={160 * 3600}
        expanded={expanded === 'month'}
        onToggle={() => toggle('month')}
      />
    </div>
  );
}
