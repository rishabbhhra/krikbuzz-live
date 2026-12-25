'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowDown, ArrowRight, ArrowUp, Medal, Minus, RefreshCw, Trophy } from 'lucide-react';
import { LeaderboardEntryDTO } from '@krikbuzz/shared';
import { useAuth } from '@/context/AuthContext';
import { apiFetch, getMatchWsUrl } from '@/lib/api';

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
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
          deltas[e.userId] = prev[e.userId] - e.rank; // positive = moved up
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

  const first = entries[0] ?? null;
  const second = entries[1] ?? null;
  const third = entries[2] ?? null;
  const currentUserEntry = user ? entries.find((e) => e.userId === user.id) : null;

  const podiumCards = [
    {
      entry: second,
      place: 2,
      label: 'Silver • #2',
      orderClass: 'order-2 md:order-1 md:mt-6',
      borderClass: 'border-t-4 border-t-slate-300 border-slate-500/30',
      badgeClass: 'bg-slate-300/15 text-slate-200 border-slate-400/40',
      avatarClass: 'bg-slate-800 text-slate-200 border-slate-500/50',
    },
    {
      entry: first,
      place: 1,
      label: 'Champion • #1',
      orderClass: 'order-1 md:order-2',
      borderClass: 'border-t-4 border-t-amber-400 border-amber-500/40',
      badgeClass: 'bg-amber-400/15 text-amber-300 border-amber-400/50',
      avatarClass: 'bg-amber-950/70 text-amber-300 border-amber-400/60',
    },
    {
      entry: third,
      place: 3,
      label: 'Bronze • #3',
      orderClass: 'order-3 md:mt-10',
      borderClass: 'border-t-4 border-t-amber-700 border-amber-800/40',
      badgeClass: 'bg-amber-700/15 text-amber-500 border-amber-700/40',
      avatarClass: 'bg-amber-950/40 text-amber-500 border-amber-700/50',
    },
  ];

  return (
    <div className="min-h-[calc(100vh-4rem)] broadcast-pitch-bg">
      {/* Cinematic Trophy Hero */}
      <section className="relative overflow-hidden border-b border-[#9BA8A0]/15">
        <div className="pointer-events-none absolute inset-0 z-0">
          <Image
            src="/images/cricket-trophy-hero.jpg"
            alt="Cricket championship trophy illuminated by stadium floodlights"
            fill
            priority
            sizes="100vw"
            className="object-cover object-center opacity-50"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#070B09]/92 via-[#0B1711]/75 to-[#070B09]/90" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#070B09] via-transparent to-[#070B09]/60" />
        </div>

        <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 py-12 sm:py-16 flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#B7F34A]">
              <Trophy className="h-3.5 w-3.5" />
              Krikbuzz Championship Standings
            </div>
            <h1 className="font-score text-4xl sm:text-5xl font-bold uppercase tracking-tight text-[#F3F7F3]">
              Prediction Leaderboard
            </h1>
            <p className="text-sm text-[#9BA8A0] leading-relaxed">
              Live rankings calculated from completed over predictions. Earn{' '}
              <strong className="text-[#F3F7F3]">10 pts</strong> for an exact run bucket and{' '}
              <strong className="text-[#F3F7F3]">3 pts</strong> for an adjacent bucket.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {currentUserEntry && (
              <div className="rounded-lg border border-[#1D603A] bg-[#0B1711]/90 px-4 py-2.5 text-xs">
                <div className="text-[#9BA8A0]">Your Standing</div>
                <div className="font-score text-xl font-bold text-[#B7F34A]">
                  #{currentUserEntry.rank} • {currentUserEntry.totalPoints} pts
                </div>
              </div>
            )}
            <Link
              href="/matches/demo"
              className="inline-flex items-center gap-2 rounded-lg bg-[#B7F34A] px-5 py-3 text-xs font-extrabold uppercase tracking-wider text-[#070B09] hover:bg-[#c8f76e] transition-colors"
            >
              Predict Next Over
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* Main Standings Content */}
      <div className="mx-auto max-w-6xl px-4 sm:px-6 py-10 space-y-10">
        {loading ? (
          <div className="space-y-6 animate-pulse">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="h-44 rounded-lg stadium-surface" />
              <div className="h-52 rounded-lg stadium-surface" />
              <div className="h-40 rounded-lg stadium-surface" />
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
              className="inline-flex items-center gap-2 rounded-md bg-[#B7F34A] px-4 py-2 text-xs font-bold text-[#070B09]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry
            </button>
          </div>
        ) : entries.length === 0 ? (
          <div className="rounded-lg stadium-surface p-12 text-center space-y-3">
            <Trophy className="h-8 w-8 text-[#9BA8A0] mx-auto" />
            <h2 className="text-base font-bold text-[#F3F7F3]">No Scored Predictions Yet</h2>
            <p className="text-xs text-[#9BA8A0] max-w-md mx-auto">
              Once an over completes with submitted fan predictions, the championship podium and
              ranking table will populate automatically.
            </p>
            <Link
              href="/matches/demo"
              className="inline-flex items-center gap-1.5 rounded-md bg-[#B7F34A] px-4 py-2 text-xs font-bold text-[#070B09]"
            >
              Submit a Prediction
            </Link>
          </div>
        ) : (
          <>
            {/* Top-3 Championship Podium */}
            <section className="space-y-4">
              <div className="flex items-center justify-between border-b border-[#9BA8A0]/15 pb-2.5">
                <h2 className="font-score text-2xl font-bold uppercase tracking-wide text-[#F3F7F3]">
                  Top 3 Podium
                </h2>
                <span className="text-xs text-[#9BA8A0]">{entries.length} ranked fan(s)</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
                {podiumCards.map(({ entry, place, label, orderClass, borderClass, badgeClass, avatarClass }) => (
                  <div
                    key={place}
                    className={`rounded-lg stadium-surface border p-5 space-y-4 ${orderClass} ${borderClass}`}
                  >
                    <div className="flex items-center justify-between">
                      <span className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-[11px] font-bold uppercase ${badgeClass}`}>
                        <Medal className="h-3.5 w-3.5" />
                        {label}
                      </span>
                      {entry && rankDelta[entry.userId] ? (
                        <span className={`inline-flex items-center gap-0.5 text-[11px] font-bold ${rankDelta[entry.userId] > 0 ? 'text-[#B7F34A]' : 'text-[#FF4545]'}`}>
                          {rankDelta[entry.userId] > 0 ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />}
                          {Math.abs(rankDelta[entry.userId])}
                        </span>
                      ) : null}
                    </div>

                    {entry ? (
                      <>
                        <div className="flex items-center gap-3">
                          <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border font-score text-base font-bold ${avatarClass}`}>
                            {getInitials(entry.userName)}
                          </div>
                          <div className="min-w-0">
                            <div className="truncate text-base font-bold text-[#F3F7F3]">
                              {entry.userName}
                              {user?.id === entry.userId && (
                                <span className="ml-1.5 text-[11px] font-semibold text-[#B7F34A]">(You)</span>
                              )}
                            </div>
                            <div className="text-xs text-[#9BA8A0]">
                              {entry.correctPredictions}/{entry.totalPredictions} exact • {entry.accuracy}% accuracy
                            </div>
                          </div>
                        </div>

                        <div className="border-t border-[#9BA8A0]/15 pt-3 flex items-baseline justify-between">
                          <span className="text-xs uppercase tracking-wider text-[#9BA8A0]">Total Points</span>
                          <span className="font-score text-3xl font-bold tabular-nums text-[#B7F34A]">
                            {entry.totalPoints}
                          </span>
                        </div>
                      </>
                    ) : (
                      <div className="py-6 text-center text-xs text-[#9BA8A0]">
                        Position #{place} open
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>

            {/* Full Championship Ranking Table */}
            <section className="rounded-lg stadium-surface overflow-hidden">
              <div className="flex items-center justify-between border-b border-[#9BA8A0]/15 px-5 py-3.5">
                <h2 className="font-score text-xl font-bold uppercase tracking-wide text-[#F3F7F3]">
                  Official Standings
                </h2>
                <span className="text-[11px] text-[#9BA8A0]">Updates live after every over</span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#9BA8A0]/15 bg-[#070B09]/50 text-[11px] uppercase tracking-wider text-[#9BA8A0]">
                      <th className="py-3 pl-5 pr-3">Pos</th>
                      <th className="py-3 px-3">Move</th>
                      <th className="py-3 px-3">Predictor</th>
                      <th className="py-3 px-3 text-right">Exact</th>
                      <th className="py-3 px-3 text-right">Played</th>
                      <th className="py-3 px-3 text-right">Accuracy</th>
                      <th className="py-3 pl-3 pr-5 text-right">Points</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#9BA8A0]/10">
                    {entries.map((entry) => {
                      const isMe = user?.id === entry.userId;
                      const delta = rankDelta[entry.userId] ?? 0;
                      return (
                        <tr
                          key={entry.userId}
                          className={isMe ? 'bg-[#102D20]/60' : 'hover:bg-[#102D20]/25 transition-colors'}
                        >
                          <td className="py-3.5 pl-5 pr-3 font-score text-base font-bold text-[#F3F7F3]">
                            #{entry.rank}
                          </td>
                          <td className="py-3.5 px-3">
                            {delta > 0 ? (
                              <span className="inline-flex items-center gap-0.5 font-mono font-bold text-[#B7F34A]">
                                <ArrowUp className="h-3.5 w-3.5" />
                                {delta}
                              </span>
                            ) : delta < 0 ? (
                              <span className="inline-flex items-center gap-0.5 font-mono font-bold text-[#FF4545]">
                                <ArrowDown className="h-3.5 w-3.5" />
                                {Math.abs(delta)}
                              </span>
                            ) : (
                              <span className="inline-flex items-center text-[#9BA8A0]">
                                <Minus className="h-3.5 w-3.5" />
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-3">
                            <div className="flex items-center gap-2.5">
                              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#1D603A] bg-[#102D20] text-[10px] font-bold text-[#F3F7F3]">
                                {getInitials(entry.userName)}
                              </div>
                              <span className="font-semibold text-[#F3F7F3]">
                                {entry.userName}
                                {isMe && (
                                  <span className="ml-1.5 text-[10px] font-bold text-[#B7F34A]">(You)</span>
                                )}
                              </span>
                            </div>
                          </td>
                          <td className="py-3.5 px-3 text-right font-mono tabular-nums text-[#F3F7F3]">
                            {entry.correctPredictions}
                          </td>
                          <td className="py-3.5 px-3 text-right font-mono tabular-nums text-[#9BA8A0]">
                            {entry.totalPredictions}
                          </td>
                          <td className="py-3.5 px-3 text-right font-mono tabular-nums text-[#9BA8A0]">
                            {entry.accuracy}%
                          </td>
                          <td className="py-3.5 pl-3 pr-5 text-right font-score text-lg font-bold tabular-nums text-[#B7F34A]">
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
