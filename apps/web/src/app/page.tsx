'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  ArrowRight,
  BarChart3,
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

const PILLARS = [
  {
    icon: Sparkles,
    title: 'AI Ball Commentary',
    badge: 'Non-Blocking Gemini',
    description:
      'Every delivery gets crisp broadcast commentary asynchronously post-broadcast, with deterministic fallbacks when offline.',
  },
  {
    icon: Target,
    title: 'Over Predictions',
    badge: '10 / 3 / 0 Points',
    description:
      'Lock in 0–5, 6–10, or 11+ runs before each over starts. Server-side locking and automatic live leaderboard scoring.',
  },
  {
    icon: BarChart3,
    title: 'Live Statistics',
    badge: 'Real-Time Analytics',
    description:
      'Manhattan & Run Worm charts, partnership splits, strike rates, and win-probability projections derived strictly from persisted balls.',
  },
  {
    icon: MessageSquare,
    title: 'Fan Community',
    badge: 'Rate-Limited & Moderated',
    description:
      'Match-specific live fan chat with sliding-window rate limits (5 msgs/10s) and AI moderation returning HTTP 422 on abuse.',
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
        // API may not be reachable during static render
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
    <div className="stadium-hero-bg">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 py-12 sm:py-16 space-y-20">
        {/* Cinematic Stadium Hero + Featured Live Match */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-950/60 px-3.5 py-1 text-xs font-semibold text-emerald-300">
              <span className="h-2 w-2 rounded-full bg-lime-400 animate-pulse" />
              Always-Live Match Centre • Sub-Second WebSocket Feed
            </div>

            <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-white leading-[1.05]">
              THE GAME{' '}
              <span className="bg-gradient-to-r from-emerald-400 to-lime-400 bg-clip-text text-transparent">
                NEVER STOPS.
              </span>
            </h1>

            <p className="text-base sm:text-lg text-slate-300/90 max-w-xl leading-relaxed">
              Experience a night-match cricket broadcast engine: sequenced ball-by-ball streaming
              with missed-ball recovery, over predictions, moderated fan chat, and database-grounded
              AI match intelligence.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/matches/demo"
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-emerald-950/50 hover:bg-emerald-500 transition-all"
              >
                <Radio className="h-4 w-4" />
                Enter Match Centre
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/leaderboard"
                className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-5 py-3 text-sm font-semibold text-slate-200 hover:bg-white/10 hover:text-white transition-colors"
              >
                <Trophy className="h-4 w-4 text-amber-400" />
                Live Leaderboard
              </Link>
            </div>

            <div className="grid grid-cols-3 gap-4 pt-4 border-t border-white/10 max-w-md text-xs">
              <div>
                <div className="font-mono text-lg font-bold text-white">3s</div>
                <div className="text-slate-400">Ball Cadence</div>
              </div>
              <div>
                <div className="font-mono text-lg font-bold text-emerald-400">&lt;1s</div>
                <div className="text-slate-400">WS Fan-Out</div>
              </div>
              <div>
                <div className="font-mono text-lg font-bold text-lime-400">100%</div>
                <div className="text-slate-400">DB-Grounded AI</div>
              </div>
            </div>
          </div>

          {/* Featured Live Broadcast Card */}
          <div className="lg:col-span-6">
            <div className="rounded-2xl border border-white/10 pitch-turf-bg p-6 shadow-2xl space-y-5">
              <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
                      {match?.tournament || 'Krikbuzz Champions Trophy 2026'}
                    </span>
                    <span className="rounded border border-white/15 bg-white/5 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-300">
                      Simulated Demo
                    </span>
                  </div>
                  <h2 className="text-lg font-bold text-white mt-1">
                    {match?.title || 'India vs Australia — T20 Showdown'}
                  </h2>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/40 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  LIVE
                </span>
              </div>

              {loading ? (
                <div className="py-10 space-y-3 animate-pulse">
                  <div className="h-10 w-44 rounded bg-white/10" />
                  <div className="h-4 w-64 rounded bg-white/10" />
                </div>
              ) : match?.score ? (
                <div className="space-y-5">
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-sky-500/40 bg-sky-950/80 text-xs font-extrabold text-sky-300">
                        {match.teamAShort}
                      </div>
                      <div>
                        <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                          Innings {match.score.inningsNumber} • <span className="text-emerald-400">{match.score.battingTeam}</span>
                        </div>
                        <div className="flex items-baseline gap-2.5 mt-0.5">
                          <span className="font-mono text-4xl font-extrabold tabular-nums text-white">
                            {match.score.totalRuns}/{match.score.wickets}
                          </span>
                          <span className="font-mono text-base font-medium tabular-nums text-slate-400">
                            ({match.score.oversDisplay} ov)
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="text-[11px] uppercase tracking-wider text-slate-400">CRR</div>
                      <div className="font-mono text-xl font-bold tabular-nums text-lime-400">
                        {match.score.runRate.toFixed(2)}
                      </div>
                    </div>
                  </div>

                  {match.score.target !== null && (
                    <div className="rounded-lg border border-white/10 bg-black/30 px-3.5 py-2 text-xs text-slate-300 flex items-center justify-between">
                      <span>Target: <strong className="text-white">{match.score.target}</strong></span>
                      {match.score.requiredRunRate !== null && (
                        <span>Req RR: <strong className="text-emerald-400">{match.score.requiredRunRate}</strong></span>
                      )}
                    </div>
                  )}

                  <div className="space-y-2 pt-2 border-t border-white/10">
                    <div className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-1.5 font-semibold text-slate-300">
                        <Activity className="h-3.5 w-3.5 text-emerald-400" />
                        Latest Deliveries
                      </span>
                      <Link href="/matches/demo" className="font-semibold text-emerald-400 hover:underline">
                        Open Broadcast →
                      </Link>
                    </div>
                    {recentBalls.length === 0 ? (
                      <p className="text-xs text-slate-500 py-2">Waiting for next delivery...</p>
                    ) : (
                      <div className="space-y-1.5">
                        {recentBalls.slice(0, 3).map((b) => (
                          <div
                            key={b.id}
                            className="flex items-center justify-between rounded-lg bg-black/35 px-3 py-2 text-xs border border-white/5"
                          >
                            <span className="font-mono text-slate-400">
                              {b.overNumber - 1}.{b.ballNumber}
                            </span>
                            <span className="truncate flex-1 mx-3 text-slate-200">
                              {b.commentary?.text || `${b.bowlerName} to ${b.batterName}, ${b.totalRuns} run(s)`}
                            </span>
                            <span
                              className={`font-mono font-bold px-2 py-0.5 rounded text-[11px] ${
                                b.isWicket
                                  ? 'bg-rose-500/20 text-rose-300'
                                  : b.isSix
                                  ? 'bg-amber-500/20 text-amber-300'
                                  : b.isFour
                                  ? 'bg-emerald-500/20 text-emerald-300'
                                  : 'bg-white/10 text-slate-300'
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
                  Live match feed is connecting...
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Core Platform Pillars */}
        <section className="space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
                Built Like a Modern Cricket Broadcast
              </h2>
              <p className="text-sm text-slate-400 mt-1">
                Every feature is backed by PostgreSQL persistence, Redis Pub/Sub, and guarded Gemini AI.
              </p>
            </div>
            <Link
              href="/matches/demo"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400 hover:underline"
            >
              <Zap className="h-3.5 w-3.5" />
              Try Ask the Match &amp; Over Predictions →
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {PILLARS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-xl border border-white/10 bg-[#0b121c] p-5 space-y-3 hover:border-emerald-500/40 transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-950/80 border border-emerald-500/30 text-emerald-400">
                      <Icon className="h-4 w-4" />
                    </div>
                    <span className="rounded bg-white/5 px-2 py-0.5 text-[10px] font-semibold text-slate-400">
                      {item.badge}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-white">{item.title}</h3>
                  <p className="text-xs text-slate-400 leading-relaxed">{item.description}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Ask the Match Spotlight Banner */}
        <section className="rounded-2xl border border-emerald-500/25 bg-gradient-to-r from-[#091613] via-[#0b131e] to-[#0a121c] p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-lime-400">
              <Bot className="h-4 w-4" />
              Ask the Match — Zero-Hallucination Q&amp;A
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white">
              Query live match records in plain English.
            </h2>
            <p className="text-sm text-slate-400">
              Ask &ldquo;Who is the top scorer?&rdquo;, &ldquo;What happened in the previous over?&rdquo;, or
              &ldquo;What is the current partnership?&rdquo;. Every answer is calculated from PostgreSQL first.
            </p>
          </div>
          <Link
            href="/matches/demo"
            className="shrink-0 inline-flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-600/20 px-5 py-2.5 text-sm font-semibold text-emerald-300 hover:bg-emerald-600 hover:text-white transition-colors"
          >
            Open AI Insights
            <ArrowRight className="h-4 w-4" />
          </Link>
        </section>
      </div>
    </div>
  );
}
