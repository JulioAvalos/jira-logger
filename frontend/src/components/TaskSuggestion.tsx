
export interface Issue {
  key: string;
  summary: string;
  projectKey: string;
  issueType: string;
  status: string;
}

export interface Suggestion {
  suggested: string;
  confidence: number;
  reasoning?: string;
  alternatives?: string[];
  error?: string;
}

interface TaskSuggestionProps {
  suggestion: Suggestion;
  issues: Issue[];
  onSelect: (key: string) => void;
  onDismiss: () => void;
}

export default function TaskSuggestion({ suggestion, issues, onSelect, onDismiss }: TaskSuggestionProps) {
  const isConfident = suggestion.confidence >= 0.6;
  const pct = Math.round(suggestion.confidence * 100);

  function findIssue(key: string) {
    return issues?.find((i) => i.key === key);
  }

  if (isConfident) {
    const main = findIssue(suggestion.suggested);
    return (
      <div className="rounded-lg border border-indigo-500/40 bg-indigo-500/5 p-4 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-indigo-400 flex items-center gap-1">
            <span>⚡</span> Sugerencia IA ({pct}% match)
          </span>
          <button onClick={onDismiss} className="text-slate-500 hover:text-slate-300 text-lg leading-none">×</button>
        </div>
        <div className="text-sm text-slate-200">
          <span className="font-mono text-indigo-400 text-xs mr-2">{suggestion.suggested}</span>
          {main?.summary || ''}
        </div>
        {suggestion.reasoning && (
          <p className="text-xs text-slate-500 italic">{suggestion.reasoning}</p>
        )}
        <div className="flex gap-2 pt-1">
          <button
            onClick={() => onSelect(suggestion.suggested)}
            className="text-xs px-3 py-1.5 rounded bg-indigo-500 hover:bg-indigo-600 text-white transition-colors"
          >
            Usar esta task
          </button>
          {suggestion.alternatives && suggestion.alternatives.length > 0 && (
            <div className="flex gap-1">
              {suggestion.alternatives.slice(0, 2).map((alt) => (
                <button
                  key={alt}
                  onClick={() => onSelect(alt)}
                  className="text-xs px-2 py-1.5 rounded bg-slate-700 hover:bg-slate-600 text-slate-300 font-mono transition-colors"
                >
                  {alt}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  const candidates = [suggestion.suggested, ...(suggestion.alternatives || [])].slice(0, 3);
  return (
    <div className="rounded-lg border border-yellow-500/40 bg-yellow-500/5 p-4 space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-yellow-400">No estoy seguro, ¿cuál de estas es?</span>
        <button onClick={onDismiss} className="text-slate-500 hover:text-slate-300 text-lg leading-none">×</button>
      </div>
      <div className="space-y-1">
        {candidates.map((key) => {
          const issue = findIssue(key);
          return (
            <button
              key={key}
              onClick={() => onSelect(key)}
              className="w-full text-left px-3 py-2 rounded bg-slate-800 hover:bg-slate-700 text-sm text-slate-200 transition-colors flex items-center gap-2"
            >
              <span className="font-mono text-yellow-400 text-xs flex-shrink-0">{key}</span>
              <span className="truncate">{issue?.summary || key}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
