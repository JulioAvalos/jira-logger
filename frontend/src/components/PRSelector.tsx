import { useEffect, useState } from 'react';

const API = 'http://localhost:3001';

interface PR {
  html_url: string;
  number: number;
  title: string;
  repoName?: string;
  state: string;
  updated_at: string;
}

interface PRSelectorProps {
  value: string;
  onChange: (value: string) => void;
}

function timeAgo(dateStr: string) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const days = Math.floor(diff / 86400000);
  if (days === 0) return 'hoy';
  if (days === 1) return 'ayer';
  if (days < 7) return `hace ${days} días`;
  const weeks = Math.floor(days / 7);
  return `hace ${weeks} sem.`;
}

export default function PRSelector({ value, onChange }: PRSelectorProps) {
  const [prs, setPrs] = useState<PR[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const [manual, setManual] = useState(false);
  const [manualUrl, setManualUrl] = useState('');

  useEffect(() => {
    fetch(`${API}/api/github/my-prs`)
      .then((r) => r.json())
      .then((data: { prs?: PR[]; error?: string }) => {
        if (data.error) throw new Error(data.error);
        setPrs(data.prs || []);
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const filtered = prs.filter(
    (pr) =>
      pr.title.toLowerCase().includes(search.toLowerCase()) ||
      pr.repoName?.toLowerCase().includes(search.toLowerCase())
  );

  const selected = prs.find((pr) => pr.html_url === value);

  if (manual) {
    return (
      <div className="space-y-2">
        <input
          className="w-full bg-[#0f1117] border border-slate-700 rounded px-3 py-2 text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:border-indigo-500 font-mono"
          placeholder="https://github.empresa.com/org/repo/pull/42"
          value={manualUrl}
          onChange={(e) => {
            setManualUrl(e.target.value);
            onChange(e.target.value);
          }}
        />
        <button
          onClick={() => setManual(false)}
          className="text-xs text-slate-500 hover:text-slate-300"
        >
          ← Seleccionar de la lista
        </button>
      </div>
    );
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full text-left bg-[#0f1117] border border-slate-700 rounded px-3 py-2 text-sm focus:outline-none focus:border-indigo-500 flex items-center justify-between"
      >
        {selected ? (
          <span className="text-slate-200 truncate">
            #{selected.number} — {selected.title} ({selected.repoName})
          </span>
        ) : (
          <span className="text-slate-500">Seleccionar PR...</span>
        )}
        <svg className="w-4 h-4 text-slate-500 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {open && (
        <div className="absolute z-10 w-full mt-1 bg-[#1a1d27] border border-slate-700 rounded-lg shadow-xl">
          <div className="p-2">
            <input
              autoFocus
              className="w-full bg-[#0f1117] border border-slate-700 rounded px-2 py-1.5 text-xs text-slate-200 placeholder-slate-600 focus:outline-none focus:border-indigo-500"
              placeholder="Buscar PR..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="max-h-52 overflow-y-auto">
            {loading && (
              <div className="text-xs text-slate-500 text-center py-4">Cargando PRs...</div>
            )}
            {error && (
              <div className="text-xs text-red-400 text-center py-4">{error}</div>
            )}
            {!loading && !error && filtered.length === 0 && (
              <div className="text-xs text-slate-500 text-center py-4">Sin resultados</div>
            )}
            {filtered.map((pr) => (
              <button
                key={pr.html_url}
                type="button"
                onClick={() => {
                  onChange(pr.html_url);
                  setOpen(false);
                }}
                className={`w-full text-left px-3 py-2 text-xs hover:bg-slate-700 transition-colors border-b border-slate-800 last:border-0 ${
                  value === pr.html_url ? 'bg-indigo-500/10 text-indigo-300' : 'text-slate-300'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <span className="font-mono text-slate-500">#{pr.number}</span>
                  <span className="truncate font-medium">{pr.title}</span>
                </div>
                <div className="flex items-center gap-2 mt-0.5 text-slate-500">
                  <span>{pr.repoName}</span>
                  <span>•</span>
                  <span className={pr.state === 'closed' ? 'text-purple-400' : 'text-green-400'}>{pr.state}</span>
                  <span>•</span>
                  <span>{timeAgo(pr.updated_at)}</span>
                </div>
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                setManual(true);
              }}
              className="w-full text-left px-3 py-2 text-xs text-indigo-400 hover:bg-slate-700 transition-colors"
            >
              + Pegar URL manualmente
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
