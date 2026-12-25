'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowDown, ArrowUp, RefreshCw, Trophy } from 'lucide-react';
import { LeaderboardEntryDTO } from '@krikbuzz/shared';
import { useAuth } from '@/context/AuthContext';
import { apiFetch, getMatchWsUrl } from '@/lib/api';

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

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

  const podiumMeta = [
    {
      rank: 1,
      label: '01 / FIRST',
      cardClass: 'border-t-2 border-t-[#B7F34A] border-[#1D603A]/80 bg-[#0D1C14]/90',
      labelClass: 'text-[#B7F34A]',
      pointsClass: 'text-3xl text-[#B7F34A]',
      barClass: 'bg-[#B7F34A]',
    },
    {
      rank: 2,
      label: '02 / SECOND',
      cardClass: 'border-t-2 border-t-[#9BA8A0]/50',
      labelClass: 'text-[#F3F7F3]/85',
      pointsClass: 'text-2xl text-[#F3F7F3]',
      barClass: 'bg-[#1D603A]',
    },
    {
      rank: 3,
      label: '03 / THIRD',
      cardClass: 'border-t-2 border-t-[#1D603A]',
      labelClass: 'text-[#9BA8A0]',
      pointsClass: 'text-2xl text-[#F3F7F3]',
      barClass: 'bg-[#1D603A]',
    },
  ];

  return (
    <div className="min-h-[calc(100vh-4rem)] broadcast-pitch-bg">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 py-8 space-y-6">
        {/* Championship Trophy Banner */}
        <header className="relative overflow-hidden rounded-lg border border-[#1D603A]/70 bg-[#0B1711] p-6 sm:p-7">
          <div className="pointer-events-none absolute inset-0 z-0">
            <Image
              src="/images/cricket-trophy-hero.jpg"
              alt="Cricket championship trophy"
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 1024px"
              className="object-cover object-center opacity-30"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#070B09]/92 via-[#0B1711]/82 to-[#070B09]/88" />
          </div>

          <div className="relative z-10 flex flex-col sm:flex-row sm:items-end justify-between gap-5">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B7F34A]">
                <Trophy className="h-3.5 w-3.5" />
                <span>Krikbuzz Champions Trophy · Match Standings</span>
              </div>
              <h1 className="font-heading text-2xl sm:text-3xl font-semibold tracking-tight text-[#F3F7F3] leading-tight">
                Prediction Leaderboard
              </h1>
              <p className="text-xs sm:text-sm text-[#9BA8A0] leading-relaxed">
                Exact over bucket: <span className="font-medium text-[#F3F7F3]">10 pts</span> · Adjacent bucket:{' '}
                <span className="font-medium text-[#F3F7F3]">3 pts</span> · Tie-break: exact calls, then fewer overs.
              </p>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              {currentUserEntry && (
                <div className="rounded-md border border-[#1D603A] bg-[#070B09]/80 px-3.5 py-2 text-xs">
                  <div className="text-[11px] font-medium text-[#9BA8A0]">Your Rank</div>
                  <div className="font-heading text-base font-semibold tabular-nums text-[#B7F34A] leading-snug">
                    #{currentUserEntry.rank} · {currentUserEntry.totalPoints} pts
                  </div>
                </div>
              )}
              <Link
                href="/matches/demo"
                className="rounded-md bg-[#B7F34A] px-4 py-2.5 text-xs font-semibold text-[#070B09] hover:bg-[#c8f76e] transition-colors"
              >
                Match Centre →
              </Link>
            </div>
          </div>
        </header>

        {loading ? (
          <div className="space-y-4 animate-pulse">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="h-28 rounded-lg stadium-surface" />
              <div className="h-28 rounded-lg stadium-surface" />
              <div className="h-28 rounded-lg stadium-surface" />
            </div>
            <div className="h-64 rounded-lg stadium-surface" />
          </div>
        ) : error ? (
          <div className="rounded-lg stadium-surface p-8 text-center space-y-3">
            <p className="text-sm font-semibold text-[#F3F7F3]">Unable to load standings</p>
            <p className="text-xs text-[#9BA8A0]">{error}</p>
            <button
              type="button"
              onClick={() => void loadLeaderboard()}
              className="inline-flex items-center gap-2 rounded-md bg-[#B7F34A] px-4 py-2 text-xs font-semibold text-[#070B09]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry
            </button>
          </div>
        ) : entries.length === 0 ? (
          <div className="rounded-lg stadium-surface p-10 text-center space-y-3">
            <h2 className="font-heading text-base font-semibold text-[#F3F7F3]">
              No Scored Predictions Yet
            </h2>
            <p className="text-xs text-[#9BA8A0] max-w-md mx-auto leading-relaxed">
              Standings populate automatically once an over finishes with submitted fan predictions.
            </p>
            <Link
              href="/matches/demo"
              className="inline-block rounded-md bg-[#B7F34A] px-4 py-2 text-xs font-semibold text-[#070B09]"
            >
              Predict Next Over
            </Link>
          </div>
        ) : (
          <>
            {/* Top 3 Leaders */}
            <section aria-label="Top three predictors" className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {podiumMeta.map((meta, idx) => {
                const entry = topThree[idx];
                const isMe = entry && user?.id === entry.userId;
                return (
                  <div
                    key={meta.rank}
                    className={`rounded-md stadium-surface p-4 flex flex-col justify-between gap-4 ${meta.cardClass}`}
                  >
                    <div className="flex items-baseline justify-between border-b border-[#9BA8A0]/12 pb-2.5">
                      <span className={`text-[11px] font-semibold tracking-wider tabular-nums ${meta.labelClass}`}>
                        {meta.label}
                      </span>
                      {entry && (
                        <span className="text-[11px] tabular-nums text-[#9BA8A0]">
                          {entry.correctPredictions}/{entry.totalPredictions} exact
                        </span>
                      )}
                    </div>

                    {entry ? (
                      <>
                        <div className="flex items-baseline justify-between gap-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-[#1D603A]/70 bg-[#102D20]/80 text-[11px] font-semibold text-[#F3F7F3]">
                              {getInitials(entry.userName)}
                            </div>
                            <div className={`truncate font-semibold text-[#F3F7F3] ${meta.rank === 1 ? 'text-base' : 'text-sm'}`}>
                              {entry.userName}
                              {isMe && <span className="ml-1.5 text-xs font-medium text-[#B7F34A]">(You)</span>}
                            </div>
                          </div>
                          <div className="text-right shrink-0 flex items-baseline gap-1">
                            <span className={`font-heading font-semibold tabular-nums leading-none ${meta.pointsClass}`}>
                              {entry.totalPoints}
                            </span>
                            <span className="text-[11px] text-[#9BA8A0]">pts</span>
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <div className="flex justify-between text-[11px] text-[#9BA8A0]">
                            <span>Accuracy</span>
                            <span className="font-medium tabular-nums text-[#F3F7F3]">{entry.accuracy}%</span>
                          </div>
                          <div className="h-1 w-full rounded-full bg-[#070B09] overflow-hidden">
                            <div
                              className={`h-full ${meta.barClass}`}
                              style={{ width: `${Math.min(100, entry.accuracy)}%` }}
                            />
                          </div>
                        </div>
                      </>
                    ) : (
                      <div className="py-4 text-xs text-[#9BA8A0]">Position open</div>
                    )}
                  </div>
                );
              })}
            </section>

            {/* Full Standings Table */}
            <section className="rounded-lg stadium-surface overflow-hidden">
              <div className="flex items-center justify-between border-b border-[#9BA8A0]/15 px-4 py-3">
                <h2 className="font-heading text-sm font-semibold text-[#F3F7F3]">
                  Official Standings
                </h2>
                <span className="text-xs tabular-nums text-[#9BA8A0]">
                  {entries.length} predictor{entries.length === 1 ? '' : 's'}
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#9BA8A0]/15 bg-[#070B09]/50 text-[11px] font-medium text-[#9BA8A0]">
                      <th className="py-2.5 pl-4 pr-2 w-12">Pos</th>
                      <th className="py-2.5 px-2 w-12 text-center">Move</th>
                      <th className="py-2.5 px-3">Predictor</th>
                      <th className="py-2.5 px-3 text-right">Exact</th>
                      <th className="py-2.5 px-3 text-right hidden sm:table-cell">Overs</th>
                      <th className="py-2.5 px-3 text-right">Accuracy</th>
                      <th className="py-2.5 pl-3 pr-4 text-right">Points</th>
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
                            isMe ? 'bg-[#102D20]/60' : 'hover:bg-[#102D20]/30'
                          }`}
                        >
                          <td className="py-3 pl-4 pr-2 font-semibold tabular-nums text-[#F3F7F3]">
                            {entry.rank}
                          </td>
                          <td className="py-3 px-2 text-center tabular-nums text-[11px]">
                            {delta > 0 ? (
                              <span className="inline-flex items-center gap-0.5 text-[#B7F34A] font-semibold">
                                <ArrowUp className="h-3 w-3" />
                                {delta}
                              </span>
                            ) : delta < 0 ? (
                              <span className="inline-flex items-center gap-0.5 text-[#FF4545] font-semibold">
                                <ArrowDown className="h-3 w-3" />
                                {Math.abs(delta)}
                              </span>
                            ) : (
                              <span className="text-[#9BA8A0]/60">—</span>
                            )}
                          </td>
                          <td className="py-3 px-3 font-medium text-[#F3F7F3]">
                            <div className="flex items-center gap-2.5">
                              <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded border border-[#1D603A] bg-[#102D20] text-[10px] font-semibold text-[#F3F7F3]">
                                {getInitials(entry.userName)}
                              </span>
                              <span>
                                {entry.userName}
                                {isMe && (
                                  <span className="ml-1.5 text-[11px] font-medium text-[#B7F34A]">
                                    (You)
                                  </span>
                                )}
                              </span>
                            </div>
                          </td>
                          <td className="py-3 px-3 text-right tabular-nums text-[#F3F7F3]">
                            {entry.correctPredictions}
                          </td>
                          <td className="py-3 px-3 text-right tabular-nums text-[#9BA8A0] hidden sm:table-cell">
                            {entry.totalPredictions}
                          </td>
                          <td className="py-3 px-3 text-right tabular-nums text-[#9BA8A0]">
                            {entry.accuracy}%
                          </td>
                          <td className="py-3 pl-3 pr-4 text-right font-heading text-sm font-semibold tabular-nums text-[#B7F34A]">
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
