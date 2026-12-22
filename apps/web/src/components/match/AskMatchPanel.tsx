'use client';

import React, { useState } from 'react';
import { Bot, Send, Loader2, Sparkles } from 'lucide-react';
import { ApiError, apiFetch } from '@/lib/api';

interface AskMatchPanelProps {
  matchId: string;
}

const SUGGESTED_QUESTIONS = [
  'Who is the top scorer?',
  'How many wickets have fallen?',
  'What is the current run rate?',
  'How many runs did the last over produce?',
  'Which bowler has taken the most wickets?',
];

export function AskMatchPanel({ matchId }: AskMatchPanelProps) {
  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [history, setHistory] = useState<Array<{ q: string; a: string }>>([]);
  const [error, setError] = useState<string | null>(null);

  const ask = async (qText: string) => {
    const trimmed = qText.trim();
    if (!trimmed) return;
    setError(null);
    setAsking(true);

    try {
      const res = await apiFetch<{ answer: string }>(`/api/matches/${matchId}/ask`, {
        method: 'POST',
        body: JSON.stringify({ question: trimmed }),
      });
      setHistory((prev) => [{ q: trimmed, a: res.answer }, ...prev].slice(0, 6));
      setQuestion('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to query match AI.');
    } finally {
      setAsking(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void ask(question);
  };

  return (
    <div className="rounded-xl border border-slate-800 bg-[#0d1523] p-5 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Bot className="h-4 w-4 text-emerald-400" />
          <h3 className="text-sm font-semibold text-white">Ask the Match</h3>
        </div>
        <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
          <Sparkles className="h-3 w-3 text-emerald-400" />
          DB-Grounded AI
        </span>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {SUGGESTED_QUESTIONS.map((sq) => (
          <button
            key={sq}
            type="button"
            disabled={asking}
            onClick={() => void ask(sq)}
            className="rounded-md border border-slate-700/80 bg-slate-900/70 px-2.5 py-1 text-[11px] text-slate-300 hover:border-emerald-500/50 hover:text-white transition-colors"
          >
            {sq}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="flex items-center gap-2">
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask any live match statistic..."
          aria-label="Ask the match question"
          className="flex-1 rounded-md border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
        />
        <button
          type="submit"
          disabled={asking || question.trim().length < 3}
          aria-label="Submit question"
          className="rounded-md bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50 transition-colors"
        >
          {asking ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        </button>
      </form>

      {error && (
        <div role="alert" className="text-xs text-rose-400">
          {error}
        </div>
      )}

      {history.length > 0 && (
        <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
          {history.map((item, idx) => (
            <div key={idx} className="rounded-lg border border-slate-800 bg-slate-900/60 p-3 space-y-1">
              <div className="text-[11px] font-medium text-emerald-400">Q: {item.q}</div>
              <div className="text-xs text-slate-200 leading-relaxed">{item.a}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
