import React, { useEffect, useRef, useState, useCallback } from 'react';
import TaskSuggestion, { Issue, Suggestion } from './TaskSuggestion.tsx';
import PRSelector from './PRSelector.tsx';
import HoursDashboard from './HoursDashboard.tsx';
import WorklogHistory from './WorklogHistory.tsx';

const API = 'http://localhost:3001';

function today() {
  return new Date().toISOString().split('T')[0];
}

function currentTime() {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

function buildStarted(date: string, time: string) {
  const [y, mo, d] = date.split('-');
  const [h, mi] = time.split(':');
  const dt = new Date(+y, +mo - 1, +d, +h, +mi, 0);
  const offset = -dt.getTimezoneOffset();
  const sign = offset >= 0 ? '+' : '-';
  const absOffset = Math.abs(offset);
  const offH = String(Math.floor(absOffset / 60)).padStart(2, '0');
  const offM = String(absOffset % 60).padStart(2, '0');
  return `${y}-${mo}-${d}T${String(h).padStart(2, '0')}:${String(mi).padStart(2, '0')}:00.000${sign}${offH}${offM}`;
}

function IssueTypeBadge({ type }: { type: string }) {
  const map: Record<string, string> = {
    Story: 'bg-green-500/20 text-green-400',
    Bug: 'bg-red-500/20 text-red-400',
    Task: 'bg-blue-500/20 text-blue-400',
    Subtask: 'bg-purple-500/20 text-purple-400',
  };
  const cls = map[type] || 'bg-slate-700 text-slate-400';
  return <span className={`text-xs px-1.5 py-0.5 rounded font-medium ${cls}`}>{type || '?'}</span>;
}

interface ToastData {
  message: string;
  type: 'success' | 'error';
}

function Toast({ message, type, onClose }: ToastData & { onClose: () => void }) {
  useEffect(() => {
    const t = setTimeout(onClose, 4000);
    return () => clearTimeout(t);
  }, [onClose]);

  return (
    <div
      className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-lg shadow-lg text-sm flex items-center gap-2 ${
        type === 'success' ? 'bg-green-500/20 border border-green-500/40 text-green-300' : 'bg-red-500/20 border border-red-500/40 text-red-300'
      }`}
    >
      <span>{type === 'success' ? '✓' : '✗'}</span>
      <span>{message}</span>
      <button onClick={onClose} className="ml-2 opacity-60 hover:opacity-100">×</button>
    </div>
  );
}

function Spinner() {
  return (
    <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
    </svg>
  );
}

export default function WorklogForm({ onWorklogCreated }: { onWorklogCreated?: () => void }) {
  const [issues, setIssues] = useState<Issue[]>([]);
  const [issuesLoading, setIssuesLoading] = useState(true);
  const [issueSearch, setIssueSearch] = useState('');

  const [description, setDescription] = useState('');
  const [selectedTask, setSelectedTask] = useState<string | null>(null);
  const [manualSelection, setManualSelection] = useState(false);
  const [hasPR, setHasPR] = useState(false);
  const [prLink, setPrLink] = useState('');
  const [date, setDate] = useState(today());
  const [time, setTime] = useState(currentTime());
  const [duration, setDuration] = useState('');

  const [suggestion, setSuggestion] = useState<Suggestion | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<ToastData | null>(null);
  const [dashboardKey, setDashboardKey] = useState(0);

  useEffect(() => {
    fetch(`${API}/api/jira/my-issues`)
      .then((r) => r.json())
      .then((data: { issues?: Issue[] }) => setIssues(data.issues || []))
      .catch(() => {})
      .finally(() => setIssuesLoading(false));
  }, []);

  const fetchSuggestion = useCallback(
    async (text: string) => {
      if (!text || text.length < 10 || issues.length === 0) return;
      setAiLoading(true);
      try {
        const res = await fetch(`${API}/api/ai/suggest-task`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            description: text,
            issues: issues.map((i) => ({ key: i.key, summary: i.summary, project: i.projectKey })),
          }),
        });
        const data: Suggestion = await res.json();
        if (!data.error) {
          setSuggestion(data);
          if (!manualSelection && data.confidence >= 0.6) {
            setSelectedTask(data.suggested);
          }
        }
      } catch {
        // silent fail
      } finally {
        setAiLoading(false);
      }
    },
    [issues, manualSelection]
  );

  function handleDescriptionChange(e: React.ChangeEvent<HTMLTextAreaElement>) {
    const val = e.target.value;
    setDescription(val);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => fetchSuggestion(val), 800);
  }

  function handleIssueClick(issue: Issue) {
    setSelectedTask(issue.key);
    setManualSelection(true);
    setSuggestion(null);
  }

  function handleSuggestionSelect(key: string) {
    setSelectedTask(key);
    setManualSelection(true);
    setSuggestion(null);
  }

  function handleSuggestionDismiss() {
    setSuggestion(null);
  }

  function setQuickDuration(val: string) {
    setDuration(val);
  }

  function showToast(message: string, type: 'success' | 'error') {
    setToast({ message, type });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!description.trim()) return showToast('La descripción es requerida', 'error');
    if (!selectedTask) return showToast('Selecciona una tarea de Jira', 'error');
    if (!duration.trim()) return showToast('La duración es requerida', 'error');

    setSubmitting(true);
    try {
      const started = buildStarted(date, time);
      const body = {
        issueKey: selectedTask,
        description: description.trim(),
        timeSpent: duration.trim(),
        started,
        ...(hasPR && prLink ? { prLink } : {}),
      };

      const res = await fetch(`${API}/api/jira/worklog`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data: { error?: string } = await res.json();

      if (!res.ok) throw new Error(data.error || 'Error al registrar worklog');

      showToast(`Worklog registrado en ${selectedTask}`, 'success');
      setDescription('');
      setSelectedTask(null);
      setManualSelection(false);
      setSuggestion(null);
      setDuration('');
      setHasPR(false);
      setPrLink('');
      setDate(today());
      setTime(currentTime());
      setDashboardKey((k) => k + 1);
      if (onWorklogCreated) onWorklogCreated();
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  const filteredIssues = issues.filter(
    (i) =>
      i.key.toLowerCase().includes(issueSearch.toLowerCase()) ||
      i.summary.toLowerCase().includes(issueSearch.toLowerCase())
  );

  const selectedIssue = issues.find((i) => i.key === selectedTask);

  return (
    <div className="p-6 max-w-full">
      <h1 className="text-xl font-semibold text-white mb-6">Registrar Horas</h1>

      <div className="mb-6">
        <HoursDashboard key={dashboardKey} />
      </div>

      <div className="flex gap-6">
        {/* Left column — form */}
        <div className="flex-[3] space-y-4">
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Description */}
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">
                Descripción <span className="text-red-400">*</span>
              </label>
              <textarea
                className="w-full bg-[#1a1d27] border border-slate-700 rounded-lg px-3 py-2.5 text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 resize-none"
                rows={4}
                placeholder="¿Qué hiciste? Sé detallado..."
                value={description}
                onChange={handleDescriptionChange}
              />
              {aiLoading && (
                <div className="flex items-center gap-2 mt-1 text-xs text-slate-500">
                  <Spinner />
                  <span>Analizando con IA...</span>
                </div>
              )}
            </div>

            {/* AI suggestion */}
            {suggestion && !aiLoading && (
              <TaskSuggestion
                suggestion={suggestion}
                issues={issues}
                onSelect={handleSuggestionSelect}
                onDismiss={handleSuggestionDismiss}
              />
            )}

            {/* Selected task display */}
            {selectedTask && (
              <div className="flex items-center gap-2 text-sm bg-indigo-500/10 border border-indigo-500/30 rounded-lg px-3 py-2">
                <span className="text-indigo-400 font-mono text-xs">{selectedTask}</span>
                <span className="text-slate-300 truncate flex-1">{selectedIssue?.summary}</span>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedTask(null);
                    setManualSelection(false);
                  }}
                  className="text-slate-500 hover:text-slate-300 text-sm flex-shrink-0"
                >
                  ×
                </button>
              </div>
            )}

            {/* PR toggle */}
            <div>
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <div
                  onClick={() => setHasPR((p) => !p)}
                  className={`relative w-9 h-5 rounded-full transition-colors ${hasPR ? 'bg-indigo-500' : 'bg-slate-700'}`}
                >
                  <div className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white transition-transform ${hasPR ? 'translate-x-4' : ''}`} />
                </div>
                <span className="text-sm text-slate-400">¿Tiene PR asociado?</span>
              </label>
              {hasPR && (
                <div className="mt-2">
                  <PRSelector value={prLink} onChange={setPrLink} />
                </div>
              )}
            </div>

            {/* Date + time */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Fecha</label>
                <input
                  type="date"
                  className="w-full bg-[#1a1d27] border border-slate-700 rounded px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-indigo-500 font-mono"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Hora de inicio</label>
                <input
                  type="time"
                  className="w-full bg-[#1a1d27] border border-slate-700 rounded px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-indigo-500 font-mono"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                />
              </div>
            </div>

            {/* Duration */}
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">
                Duración <span className="text-red-400">*</span>
                <span className="text-slate-600 ml-1">(ej: 1h 30m, 45m, 2h)</span>
              </label>
              <input
                type="text"
                className="w-full bg-[#1a1d27] border border-slate-700 rounded px-3 py-2 text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:border-indigo-500 font-mono"
                placeholder="1h 30m"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
              />
              <div className="flex gap-2 mt-2">
                {['30m', '1h', '1h 30m', '2h'].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setQuickDuration(preset)}
                    className={`text-xs px-2.5 py-1 rounded font-mono transition-colors ${
                      duration === preset
                        ? 'bg-indigo-500 text-white'
                        : 'bg-slate-700 text-slate-400 hover:bg-slate-600 hover:text-slate-200'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            {/* Submit */}
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-lg bg-indigo-500 hover:bg-indigo-600 disabled:opacity-60 text-white font-medium text-sm flex items-center justify-center gap-2 transition-colors"
            >
              {submitting ? (
                <>
                  <Spinner />
                  <span>Registrando...</span>
                </>
              ) : (
                'Registrar Worklog'
              )}
            </button>
          </form>

          <WorklogHistory key={dashboardKey} />
        </div>

        {/* Right column — issues */}
        <div className="flex-[2] bg-[#1a1d27] rounded-lg border border-slate-800 flex flex-col max-h-[calc(100vh-180px)]">
          <div className="p-3 border-b border-slate-800">
            <div className="text-xs font-medium text-slate-400 mb-2">
              Mis tareas activas {issues.length > 0 && <span className="text-slate-600">({issues.length})</span>}
            </div>
            <input
              className="w-full bg-[#0f1117] border border-slate-700 rounded px-2.5 py-1.5 text-xs text-slate-200 placeholder-slate-600 focus:outline-none focus:border-indigo-500"
              placeholder="Buscar tarea..."
              value={issueSearch}
              onChange={(e) => setIssueSearch(e.target.value)}
            />
          </div>
          <div className="flex-1 overflow-y-auto">
            {issuesLoading && (
              <div className="text-xs text-slate-500 text-center py-8 animate-pulse">Cargando tareas...</div>
            )}
            {!issuesLoading && filteredIssues.length === 0 && (
              <div className="text-xs text-slate-600 text-center py-8">No hay tareas disponibles</div>
            )}
            {filteredIssues.map((issue) => (
              <button
                key={issue.key}
                type="button"
                onClick={() => handleIssueClick(issue)}
                className={`w-full text-left p-3 border-b border-slate-800 last:border-0 hover:bg-slate-800 transition-colors ${
                  selectedTask === issue.key ? 'bg-indigo-500/10 border-l-2 border-l-indigo-500' : ''
                }`}
              >
                <div className="flex items-center gap-2 mb-1">
                  <IssueTypeBadge type={issue.issueType} />
                  <span className="font-mono text-xs text-indigo-400">{issue.key}</span>
                </div>
                <div className="text-xs text-slate-300 leading-relaxed">{issue.summary}</div>
                <div className="text-xs text-slate-600 mt-1">{issue.status}</div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}
    </div>
  );
}
