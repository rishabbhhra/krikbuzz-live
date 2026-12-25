'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  ArrowRight,
  Bot,
  MessageSquare,
  Radio,
  Sparkles,
  Target,
  Trophy,
  Zap,
} from 'lucide-react';
import { BallDTO, CommentaryDTO, MatchSummaryDTO } from '@krikbuzz/shared';
import { apiFetch, getMatchWsUrl } from '@/lib/api';

type BallWithCommentary = BallDTO & { commentary?: CommentaryDTO | null };

const FEATURES = [
  {
    icon: Zap,
    title: 'Real-Time Scores',
    description: 'Sub-second WebSocket delivery with automatic missed-ball replay and sequence recovery on reconnect.',
  },
  {
    icon: Sparkles,
    title: 'AI Commentary',
    description: 'Non-blocking Gemini commentary generated per delivery with deterministic fallbacks.',
  },
  {
    icon: Target,
    title: 'Smart Predictions',
    description: 'Predict runs per over before lock-in, earn points for exact or adjacent buckets, and climb the ranks.',
  },
  {
    icon: MessageSquare,
    title: 'Fan Community',
    description: 'Match-specific live fan chat protected by sliding-window rate limits and AI moderation.',
  },
  {
    icon: Bot,
    title: 'Ask the Match',
    description: 'Query live match statistics in natural language — strictly grounded in verified PostgreSQL data.',
  },
];

export default function HomePage() {
  const [match, setMatch] = useState<MatchSummaryDTO | null>(null);
  const [recentBalls, setRecentBalls] = useState<BallWithCommentary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    let ws: WebSocket | null = null;

    async function loadInitial() {
      try {
        const [matchesRes, ballsRes] = await Promise.all([
          apiFetch<{ matches: MatchSummaryDTO[] }>('/api/matches'),
          apiFetch<{ balls: BallWithCommentary[] }>('/api/matches/demo/balls?since=0'),
        ]);
        if (!active) return;
        const demo = matchesRes.matches.find((m) => m.id === 'demo') ?? matchesRes.matches[0] ?? null;
        setMatch(demo);
        const latest = ballsRes.balls.slice(-6).reverse();
        setRecentBalls(latest);

        const latestSeq = ballsRes.balls[ballsRes.balls.length - 1]?.seq ?? 0;
        ws = new WebSocket(getMatchWsUrl('demo', latestSeq));
        ws.onmessage = (ev) => {
          try {
            const data = JSON.parse(ev.data);
            if (data.type === 'ball') {
              setMatch((prev) => (prev ? { ...prev, score: data.score } : prev));
              setRecentBalls((prev) => [data.ball, ...prev].slice(0, 6));
            } else if (data.type === 'commentary_update') {
              setRecentBalls((prev) =>
                prev.map((b) => (b.id === data.ballId ? { ...b, commentary: data.commentary } : b))
              );
            }
          } catch {
            // ignore parse errors
          }
        };
      } catch {
        // API may not be running during static render
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadInitial();
    return () => {
      active = false;
      ws?.close();
    };
  }, []);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 py-10 space-y-16">
      {/* Hero + Featured Live Match */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-6 space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-950/50 px-3 py-1 text-xs font-medium text-emerald-300">
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
            Always-Live Match Centre
          </div>
          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-white leading-tight">
            Every Ball. Every Stat.{' '}
            <span className="text-emerald-400">Zero Latency.</span>
          </h1>
          <p className="text-base text-slate-400 max-w-xl leading-relaxed">
            Krikbuzz Live pairs a real-time ball-by-ball engine with resilient WebSocket replay,
            over-by-over fan predictions, moderated live chat, and database-grounded AI insights.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/matches/demo"
              className="inline-flex items-center gap-2 rounded-md bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500 transition-colors"
            >
              <Radio className="h-4 w-4" />
              Enter Live Match Centre
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/leaderboard"
              className="inline-flex items-center gap-2 rounded-md border border-slate-700 bg-slate-900/70 px-4 py-2.5 text-sm font-medium text-slate-200 hover:border-slate-600 hover:text-white transition-colors"
            >
              <Trophy className="h-4 w-4 text-amber-400" />
              View Leaderboard
            </Link>
          </div>
        </div>

        {/* Live Score Preview Card */}
        <div className="lg:col-span-6">
          <div className="rounded-xl border border-slate-800 bg-[#0d1523] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
                    {match?.tournament || 'Krikbuzz Champions Trophy 2026'}
                  </span>
                  <span className="rounded bg-slate-800 border border-slate-700 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-slate-300">
                    Simulated Demo
                  </span>
                </div>
                <h2 className="text-base font-semibold text-white mt-0.5">
                  {match?.title || 'India vs Australia — T20 Showdown'}
                </h2>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded bg-emerald-500/15 border border-emerald-500/40 px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-emerald-400">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                LIVE
              </span>
            </div>

            {loading ? (
              <div className="py-10 space-y-3 animate-pulse">
                <div className="h-10 w-40 rounded bg-slate-800" />
                <div className="h-4 w-64 rounded bg-slate-800" />
              </div>
            ) : match?.score ? (
              <div className="py-5 space-y-4">
                <div className="flex items-baseline justify-between">
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                      {match.score.battingTeam} Batting (Innings {match.score.inningsNumber})
                    </div>
                    <div className="mt-1 flex items-baseline gap-3">
                      <span className="text-4xl font-bold tabular-nums text-white">
                        {match.score.totalRuns}/{match.score.wickets}
                      </span>
                      <span className="text-lg font-medium tabular-nums text-slate-400">
                        ({match.score.oversDisplay} ov)
                      </span>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-slate-400">CRR</div>
                    <div className="text-lg font-semibold tabular-nums text-slate-200">
                      {match.score.runRate.toFixed(2)}
                    </div>
                  </div>
                </div>

                {match.score.target !== null && (
                  <div className="rounded-md border border-slate-800 bg-slate-900/80 px-3 py-2 text-xs text-slate-300 flex items-center justify-between">
                    <span>Target: <strong className="text-white">{match.score.target}</strong></span>
                    {match.score.requiredRunRate !== null && (
                      <span>Req RR: <strong className="text-emerald-400">{match.score.requiredRunRate}</strong></span>
                    )}
                  </div>
                )}

                <div className="pt-2 border-t border-slate-800/80">
                  <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
                    <span className="flex items-center gap-1.5 font-medium text-slate-300">
                      <Activity className="h-3.5 w-3.5 text-emerald-400" />
                      Recent Match Activity
                    </span>
                    <Link href="/matches/demo" className="text-emerald-400 hover:underline">
                      Open Match Centre →
                    </Link>
                  </div>
                  {recentBalls.length === 0 ? (
                    <p className="text-xs text-slate-500 py-2">Waiting for next delivery...</p>
                  ) : (
                    <div className="space-y-1.5">
                      {recentBalls.slice(0, 3).map((b) => (
                        <div
                          key={b.id}
                          className="flex items-center justify-between rounded-md bg-slate-900/70 px-3 py-2 text-xs border border-slate-800/60"
                        >
                          <span className="font-mono text-slate-400">
                            {b.overNumber - 1}.{b.ballNumber}
                          </span>
                          <span className="truncate flex-1 mx-3 text-slate-300">
                            {b.commentary?.text || `${b.bowlerName} to ${b.batterName}, ${b.totalRuns} run(s)`}
                          </span>
                          <span
                            className={`font-bold px-2 py-0.5 rounded text-[11px] ${
                              b.isWicket
                                ? 'bg-rose-500/20 text-rose-300'
                                : b.isSix
                                ? 'bg-amber-500/20 text-amber-300'
                                : b.isFour
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'bg-slate-800 text-slate-300'
                            }`}
                          >
                            {b.isWicket ? 'W' : b.extraType === 'WIDE' ? 'Wd' : b.extraType === 'NO_BALL' ? 'Nb' : b.totalRuns}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="py-8 text-sm text-slate-400">
                Connect the backend API to stream the live demo match.
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="text-2xl font-bold text-white">Engineered for Live Matchday</h2>
            <p className="text-sm text-slate-400 mt-1">
              Built with PostgreSQL persistence, Redis Pub/Sub, and grounded Gemini AI.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {FEATURES.map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.title}
                className="rounded-lg border border-slate-800 bg-[#0d1523]/90 p-5 space-y-3 hover:border-slate-700 transition-colors"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-md bg-emerald-950/80 border border-emerald-700/40 text-emerald-400">
                  <Icon className="h-4 w-4" />
                </div>
                <h3 className="text-sm font-semibold text-white">{feat.title}</h3>
                <p className="text-xs text-slate-400 leading-relaxed">{feat.description}</p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
