'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Radio, MapPin, ArrowRight } from 'lucide-react';
import { MatchSummaryDTO } from '@krikbuzz/shared';
import { apiFetch } from '@/lib/api';

export default function MatchesPage() {
  const [matches, setMatches] = useState<MatchSummaryDTO[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ matches: MatchSummaryDTO[] }>('/api/matches')
      .then((res) => setMatches(res.matches))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 py-10 space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold text-white">Live &amp; Featured Matches</h1>
        <p className="text-sm text-slate-400">
          Select a match to open the real-time scoreboard, predictions, and AI assistant.
        </p>
      </div>

      {loading ? (
        <div className="h-40 rounded-xl border border-slate-800 bg-slate-900 animate-pulse" />
      ) : matches.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-800 p-10 text-center text-sm text-slate-400">
          No matches found. Start the backend server to initialize the live demo match.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {matches.map((m) => (
            <Link
              key={m.id}
              href={`/matches/${m.id}`}
              className="group rounded-2xl border border-white/10 pitch-turf-bg p-6 space-y-4 hover:border-emerald-500/50 transition-all shadow-xl"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-400">{m.tournament}</span>
                <div className="flex items-center gap-1.5">
                  {m.id === 'demo' && (
                    <span className="rounded bg-slate-800 border border-slate-700 px-1.5 py-0.5 text-[10px] font-medium uppercase text-slate-300">
                      Simulated
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1.5 rounded bg-emerald-500/15 border border-emerald-500/40 px-2 py-0.5 text-[11px] font-bold text-emerald-400">
                    <Radio className="h-3 w-3 animate-pulse" />
                    {m.status}
                  </span>
                </div>
              </div>

              <div>
                <h2 className="text-lg font-bold text-white group-hover:text-emerald-300 transition-colors">
                  {m.teamA} vs {m.teamB}
                </h2>
                <div className="flex items-center gap-1.5 text-xs text-slate-400 mt-1">
                  <MapPin className="h-3.5 w-3.5" />
                  {m.venue}
                </div>
              </div>

              {m.score && (
                <div className="flex items-baseline justify-between border-t border-slate-800 pt-3">
                  <div>
                    <span className="text-xs text-slate-400">{m.score.battingTeam}: </span>
                    <span className="text-lg font-bold tabular-nums text-white">
                      {m.score.totalRuns}/{m.score.wickets}
                    </span>
                    <span className="text-xs text-slate-400 ml-1.5">({m.score.oversDisplay} ov)</span>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400">
                    Watch Live <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              )}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
