'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowDown, ArrowUp, RefreshCw } from 'lucide-react';
import { LeaderboardEntryDTO } from '@krikbuzz/shared';
import { useAuth } from '@/context/AuthContext';
import { apiFetch, getMatchWsUrl } from '@/lib/api';

export default function LeaderboardPage() {
  const { user } = useAuth();
  const [entries, setEntries] = useState<LeaderboardEntryDTO[]>([]);
  const [rankDelta, setRankDelta] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const prevRanksRef = useRef<Record<string, number>>({});

  const applyEntries = useCallback((next: LeaderboardEntryDTO[]) => {
    const prev = prevRanksRef.current;
    if (Object.keys(prev).length > 0) {
      const deltas: Record<string, number> = {};
      for (const e of next) {
        if (prev[e.userId] !== undefined) {
          deltas[e.userId] = prev[e.userId] - e.rank;
        }
      }
      setRankDelta(deltas);
    }
    const snapshot: Record<string, number> = {};
    for (const e of next) snapshot[e.userId] = e.rank;
    prevRanksRef.current = snapshot;
    setEntries(next);
  }, []);

  const loadLeaderboard = useCallback(async () => {
    try {
      setError(null);
      const res = await apiFetch<{ leaderboard: LeaderboardEntryDTO[] }>('/api/matches/demo/leaderboard');
      applyEntries(res.leaderboard);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load leaderboard.');
    } finally {
      setLoading(false);
    }
  }, [applyEntries]);

  useEffect(() => {
    void loadLeaderboard();

    const ws = new WebSocket(getMatchWsUrl('demo'));
    ws.onmessage = (ev) => {
      try {
        const data = JSON.parse(ev.data);
        if (data.type === 'leaderboard' && Array.isArray(data.entries)) {
          applyEntries(data.entries);
        }
      } catch {
        // ignore parse errors
      }
    };
    return () => ws.close();
  }, [loadLeaderboard, applyEntries]);

  const topThree = entries.slice(0, 3);
  const currentUserEntry = user ? entries.find((e) => e.userId === user.id) : null;

  const topAccent = (rank: number) => {
    if (rank === 1) return 'border-t-2 border-t-amber-400';
    if (rank === 2) return 'border-t-2 border-t-slate-300';
    return 'border-t-2 border-t-amber-700';
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] broadcast-pitch-bg">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 py-8 sm:py-10 space-y-6">
        {/* Editorial Standings Header */}
        <header className="border-b border-[#9BA8A0]/20 pb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1">
            <div className="text-[11px] font-bold uppercase tracking-widest text-[#B7F34A]">
              Krikbuzz Champions Trophy • Demo Match
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#F3F7F3]">
              Prediction Standings
            </h1>
            <p className="text-xs text-[#9BA8A0]">
              Exact over bucket: <strong className="text-[#F3F7F3]">10 pts</strong> · Adjacent bucket:{' '}
              <strong className="text-[#F3F7F3]">3 pts</strong> · Tie-break: exact calls, then fewer overs played.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {currentUserEntry && (
              <div className="rounded-md border border-[#1D603A] bg-[#0B1711] px-3 py-1.5 text-xs">
                <span className="text-[#9BA8A0]">You: </span>
                <strong className="font-mono text-[#B7F34A]">
                  #{currentUserEntry.rank} ({currentUserEntry.totalPoints} pts)
                </strong>
              </div>
            )}
            <Link
              href="/matches/demo"
              className="rounded-md bg-[#B7F34A] px-3.5 py-2 text-xs font-bold text-[#070B09] hover:bg-[#c8f76e] transition-colors"
            >
              Match Centre →
            </Link>
          </div>
        </header>

        {loading ? (
          <div className="space-y-4 animate-pulse">
            <div className="h-24 rounded-md stadium-surface" />
            <div className="h-64 rounded-md stadium-surface" />
          </div>
        ) : error ? (
          <div className="rounded-md stadium-surface p-8 text-center space-y-3">
            <p className="text-sm font-semibold text-[#F3F7F3]">Unable to load standings</p>
            <p className="text-xs text-[#9BA8A0]">{error}</p>
            <button
              type="button"
              onClick={() => void loadLeaderboard()}
              className="inline-flex items-center gap-2 rounded-md bg-[#B7F34A] px-4 py-2 text-xs font-bold text-[#070B09]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry
            </button>
          </div>
        ) : entries.length === 0 ? (
          <div className="rounded-md stadium-surface p-10 text-center space-y-3">
            <h2 className="text-sm font-bold text-[#F3F7F3]">No Scored Predictions Yet</h2>
            <p className="text-xs text-[#9BA8A0] max-w-md mx-auto">
              Standings populate automatically once an over finishes with submitted fan predictions.
            </p>
            <Link
              href="/matches/demo"
              className="inline-block rounded-md bg-[#B7F34A] px-4 py-2 text-xs font-bold text-[#070B09]"
            >
              Predict Next Over
            </Link>
          </div>
        ) : (
          <>
            {/* Top 3 Leaders Strip (Cricinfo-style 3-column divided bar) */}
            <section
              aria-label="Top three predictors"
              className="rounded-md stadium-surface grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#9BA8A0]/15 overflow-hidden"
            >
              {[0, 1, 2].map((idx) => {
                const entry = topThree[idx];
                const rank = idx + 1;
                const isMe = entry && user?.id === entry.userId;

                return (
                  <div
                    key={rank}
                    className={`px-4 py-3.5 flex items-center justify-between gap-3 ${topAccent(rank)}`}
                  >
                    {entry ? (
                      <>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 text-[11px] font-mono uppercase text-[#9BA8A0]">
                            <span className="font-bold text-[#F3F7F3]">
                              {String(rank).padStart(2, '0')}
                            </span>
                            <span>•</span>
                            <span>
                              {entry.correctPredictions}/{entry.totalPredictions} exact ({entry.accuracy}%)
                            </span>
                          </div>
                          <div className="mt-1 truncate text-sm font-bold text-[#F3F7F3]">
                            {entry.userName}
                            {isMe && <span className="ml-1.5 text-[11px] text-[#B7F34A]">(You)</span>}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-score text-2xl font-bold tabular-nums text-[#B7F34A] leading-none">
                            {entry.totalPoints}
                          </div>
                          <div className="text-[10px] uppercase tracking-wider text-[#9BA8A0] mt-0.5">
                            pts
                          </div>
                        </div>
                      </>
                    ) : (
                      <div className="w-full py-2 text-xs text-[#9BA8A0]">
                        <span className="font-mono font-bold mr-2">{String(rank).padStart(2, '0')}</span>
                        Position open
                      </div>
                    )}
                  </div>
                );
              })}
            </section>

            {/* Compact Cricket Statistics Table */}
            <section className="rounded-md stadium-surface overflow-hidden">
              <div className="flex items-center justify-between border-b border-[#9BA8A0]/15 px-4 py-2.5 text-xs">
                <span className="font-bold uppercase tracking-wider text-[#F3F7F3]">
                  Full Standings
                </span>
                <span className="font-mono text-[11px] text-[#9BA8A0]">
                  {entries.length} predictor{entries.length === 1 ? '' : 's'}
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#9BA8A0]/15 bg-[#070B09]/50 text-[10px] font-bold uppercase tracking-wider text-[#9BA8A0]">
                      <th className="py-2.5 pl-4 pr-2 w-12">Pos</th>
                      <th className="py-2.5 px-2 w-12 text-center">Mv</th>
                      <th className="py-2.5 px-3">Predictor</th>
                      <th className="py-2.5 px-3 text-right">Exact</th>
                      <th className="py-2.5 px-3 text-right hidden sm:table-cell">Overs</th>
                      <th className="py-2.5 px-3 text-right">Acc</th>
                      <th className="py-2.5 pl-3 pr-4 text-right">Pts</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#9BA8A0]/10">
                    {entries.map((entry) => {
                      const isMe = user?.id === entry.userId;
                      const delta = rankDelta[entry.userId] ?? 0;
                      return (
                        <tr
                          key={entry.userId}
                          className={`transition-colors ${
                            isMe
                              ? 'bg-[#102D20]/60'
                              : 'hover:bg-[#102D20]/30'
                          }`}
                        >
                          <td className="py-2.5 pl-4 pr-2 font-mono font-bold tabular-nums text-[#F3F7F3]">
                            {entry.rank}
                          </td>
                          <td className="py-2.5 px-2 text-center font-mono text-[11px]">
                            {delta > 0 ? (
                              <span className="inline-flex items-center gap-0.5 text-[#B7F34A] font-bold">
                                <ArrowUp className="h-3 w-3" />
                                {delta}
                              </span>
                            ) : delta < 0 ? (
                              <span className="inline-flex items-center gap-0.5 text-[#FF4545] font-bold">
                                <ArrowDown className="h-3 w-3" />
                                {Math.abs(delta)}
                              </span>
                            ) : (
                              <span className="text-[#9BA8A0]/60">—</span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 font-medium text-[#F3F7F3]">
                            {entry.userName}
                            {isMe && (
                              <span className="ml-1.5 text-[10px] font-semibold text-[#B7F34A]">
                                (You)
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#F3F7F3]">
                            {entry.correctPredictions}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#9BA8A0] hidden sm:table-cell">
                            {entry.totalPredictions}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#9BA8A0]">
                            {entry.accuracy}%
                          </td>
                          <td className="py-2.5 pl-3 pr-4 text-right font-mono font-bold tabular-nums text-[#B7F34A]">
                            {entry.totalPoints}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
