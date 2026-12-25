'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  Activity,
  ArrowRight,
  BarChart3,
  Bot,
  Calendar,
  CheckCircle2,
  MapPin,
  MessageSquare,
  Radio,
  Sparkles,
  Target,
  Trophy,
} from 'lucide-react';
import { BallDTO, CommentaryDTO, MatchSummaryDTO } from '@krikbuzz/shared';
import { apiFetch, getMatchWsUrl } from '@/lib/api';

type BallWithCommentary = BallDTO & { commentary?: CommentaryDTO | null };

export default function HomePage() {
  const [matches, setMatches] = useState<MatchSummaryDTO[]>([]);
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
        setMatches(matchesRes.matches);
        setRecentBalls(ballsRes.balls.slice(-6).reverse());

        const latestSeq = ballsRes.balls[ballsRes.balls.length - 1]?.seq ?? 0;
        ws = new WebSocket(getMatchWsUrl('demo', latestSeq));
        ws.onmessage = (ev) => {
          try {
            const data = JSON.parse(ev.data);
            if (data.type === 'ball') {
              setMatches((prev) =>
                prev.map((m) => (m.id === 'demo' ? { ...m, score: data.score } : m))
              );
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

  const liveMatches = matches.filter((m) => m.status === 'LIVE');
  const upcomingMatches = matches.filter((m) => m.status === 'UPCOMING');
  const completedMatches = matches.filter((m) => m.status === 'COMPLETED');
  const featured = liveMatches[0] ?? matches[0] ?? null;

  return (
    <div className="bg-[#070B09] text-[#F3F7F3]">
      {/* 1. FULL-WIDTH STADIUM NIGHT HERO */}
      <section className="relative overflow-hidden border-b border-[#9BA8A0]/15">
        <div className="absolute inset-0 z-0">
          <Image
            src="/images/stadium-night.jpg"
            alt="Cricket stadium illuminated by night floodlights"
            fill
            priority
            sizes="100vw"
            className="object-cover object-center opacity-55"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#070B09]/70 via-[#070B09]/60 to-[#070B09]" />
          <div className="absolute inset-0 stadium-floodlights" />
        </div>

        <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 py-16 sm:py-24 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#FF4545]/40 bg-[#0B1711]/85 px-3.5 py-1 text-xs font-semibold text-[#F3F7F3] backdrop-blur-md">
              <span className="h-2 w-2 rounded-full bg-[#FF4545] animate-pulse" />
              STADIUM AT NIGHT • LIVE MATCH CENTRE
            </div>

            <h1 className="font-score text-5xl sm:text-7xl font-bold tracking-tight text-[#F3F7F3] leading-[0.95] uppercase">
              FEEL EVERY BALL.
              <br />
              <span className="text-[#B7F34A]">LIVE EVERY MOMENT.</span>
            </h1>

            <p className="text-base sm:text-lg text-[#9BA8A0] max-w-xl leading-relaxed">
              Experience cricket beyond the scoreboard. Live action, intelligence and every detail of the game.
            </p>

            <div className="flex flex-wrap items-center gap-3.5 pt-2">
              <Link
                href="/matches"
                className="inline-flex items-center gap-2 rounded-lg bg-[#B7F34A] px-6 py-3 text-xs sm:text-sm font-extrabold uppercase tracking-wider text-[#070B09] hover:bg-[#c8f76e] transition-colors"
              >
                <Radio className="h-4 w-4" />
                EXPLORE LIVE MATCHES
              </Link>
              <a
                href="#experience"
                className="inline-flex items-center gap-2 rounded-lg border border-[#F3F7F3]/25 bg-[#0B1711]/75 px-5 py-3 text-xs sm:text-sm font-bold uppercase tracking-wider text-[#F3F7F3] hover:border-[#B7F34A]/60 transition-colors backdrop-blur-md"
              >
                DISCOVER THE EXPERIENCE
                <ArrowRight className="h-4 w-4" />
              </a>
            </div>
          </div>

          {/* Featured Stadium Broadcast Scoreboard */}
          <div className="lg:col-span-6">
            <div className="rounded-2xl stadium-card p-6 shadow-2xl space-y-5">
              <div className="flex items-start justify-between gap-3 border-b border-[#9BA8A0]/15 pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#B7F34A]">
                      {featured?.tournament || 'Krikbuzz Champions Trophy 2026'}
                    </span>
                    <span className="rounded border border-[#9BA8A0]/25 bg-[#102D20] px-1.5 py-0.5 text-[10px] font-semibold uppercase text-[#F3F7F3]">
                      Simulated Demo
                    </span>
                  </div>
                  <h2 className="text-lg font-bold text-[#F3F7F3] mt-1">
                    {featured?.title || 'India vs Australia — T20 Showdown'}
                  </h2>
                  <div className="flex items-center gap-1.5 text-xs text-[#9BA8A0] mt-0.5">
                    <MapPin className="h-3.5 w-3.5" />
                    {featured?.venue || 'Wankhede Stadium, Mumbai'}
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FF4545]/15 border border-[#FF4545]/50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#FF4545]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#FF4545] animate-pulse" />
                  LIVE
                </span>
              </div>

              {loading ? (
                <div className="py-10 space-y-3 animate-pulse">
                  <div className="h-10 w-44 rounded bg-[#102D20]" />
                  <div className="h-4 w-64 rounded bg-[#102D20]" />
                </div>
              ) : featured?.score ? (
                <div className="space-y-5">
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3.5">
                      <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#1D603A] bg-[#102D20] font-score text-base font-bold text-[#B7F34A]">
                        {featured.teamAShort}
                      </div>
                      <div>
                        <div className="text-xs font-semibold uppercase tracking-wider text-[#9BA8A0]">
                          Innings {featured.score.inningsNumber} •{' '}
                          <span className="text-[#F3F7F3]">{featured.score.battingTeam}</span>
                        </div>
                        <div className="flex items-baseline gap-2.5 mt-0.5">
                          <span className="font-score text-5xl font-bold tabular-nums text-[#F3F7F3]">
                            {featured.score.totalRuns}/{featured.score.wickets}
                          </span>
                          <span className="font-mono text-base text-[#9BA8A0]">
                            ({featured.score.oversDisplay} ov)
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="text-[11px] uppercase tracking-wider text-[#9BA8A0]">CRR</div>
                      <div className="font-score text-2xl font-bold tabular-nums text-[#B7F34A]">
                        {featured.score.runRate.toFixed(2)}
                      </div>
                    </div>
                  </div>

                  {featured.score.target !== null && (
                    <div className="rounded-lg border border-[#1D603A]/50 bg-[#102D20]/60 px-3.5 py-2 text-xs text-[#F3F7F3] flex items-center justify-between">
                      <span>Target: <strong>{featured.score.target}</strong></span>
                      {featured.score.requiredRunRate !== null && (
                        <span>Req RR: <strong className="text-[#B7F34A]">{featured.score.requiredRunRate}</strong></span>
                      )}
                    </div>
                  )}

                  <div className="space-y-2 pt-2 border-t border-[#9BA8A0]/15">
                    <div className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-1.5 font-semibold text-[#9BA8A0]">
                        <Activity className="h-3.5 w-3.5 text-[#B7F34A]" />
                        Recent Deliveries
                      </span>
                      <Link href="/matches/demo" className="font-bold text-[#B7F34A] hover:underline">
                        Enter Match Centre →
                      </Link>
                    </div>
                    {recentBalls.length === 0 ? (
                      <p className="text-xs text-[#9BA8A0] py-2">Waiting for next delivery...</p>
                    ) : (
                      <div className="space-y-1.5">
                        {recentBalls.slice(0, 3).map((b) => (
                          <div
                            key={b.id}
                            className="flex items-center justify-between rounded-lg bg-[#070B09]/70 px-3 py-2 text-xs border border-[#9BA8A0]/10"
                          >
                            <span className="font-mono text-[#9BA8A0]">
                              {b.overNumber - 1}.{b.ballNumber}
                            </span>
                            <span className="truncate flex-1 mx-3 text-[#F3F7F3]">
                              {b.commentary?.text || `${b.bowlerName} to ${b.batterName}, ${b.totalRuns} run(s)`}
                            </span>
                            <span
                              className={`font-mono font-bold px-2 py-0.5 rounded text-[11px] ${
                                b.isWicket
                                  ? 'bg-[#FF4545]/20 text-[#FF4545]'
                                  : b.isSix || b.isFour
                                  ? 'bg-[#B7F34A]/20 text-[#B7F34A]'
                                  : 'bg-[#102D20] text-[#F3F7F3]'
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
                <div className="py-8 text-sm text-[#9BA8A0]">Connecting to stadium broadcast...</div>
              )}
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 py-16 space-y-20">
        {/* 2. FEATURED LIVE MATCHES, UPCOMING & RECENT RESULTS */}
        <section className="space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-score text-3xl font-bold uppercase tracking-wide text-[#F3F7F3]">
                Matchday Centre
              </h2>
              <p className="text-sm text-[#9BA8A0]">
                Live fixtures, upcoming schedule, and recent results from the backend.
              </p>
            </div>
            <Link href="/matches" className="text-xs font-bold uppercase tracking-wider text-[#B7F34A] hover:underline">
              View All Matches →
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {/* Featured Live */}
            <div className="rounded-xl stadium-surface p-5 space-y-4 border-t-2 border-t-[#FF4545]">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold uppercase tracking-wider text-[#FF4545] flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#FF4545] animate-pulse" />
                  Featured Live
                </span>
                <span className="text-[#9BA8A0]">{liveMatches.length} Active</span>
              </div>
              {featured ? (
                <Link href={`/matches/${featured.id}`} className="block space-y-2 group">
                  <div className="font-bold text-[#F3F7F3] group-hover:text-[#B7F34A] transition-colors">
                    {featured.teamA} vs {featured.teamB}
                  </div>
                  <div className="font-score text-2xl font-bold text-[#B7F34A]">
                    {featured.score ? `${featured.score.totalRuns}/${featured.score.wickets} (${featured.score.oversDisplay})` : 'LIVE'}
                  </div>
                  <div className="text-xs text-[#9BA8A0]">{featured.venue}</div>
                </Link>
              ) : (
                <p className="text-xs text-[#9BA8A0]">No live matches right now.</p>
              )}
            </div>

            {/* Upcoming Matches */}
            <div className="rounded-xl stadium-surface p-5 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold uppercase tracking-wider text-[#F3F7F3] flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-[#B7F34A]" />
                  Upcoming Matches
                </span>
                <span className="text-[#9BA8A0]">{upcomingMatches.length}</span>
              </div>
              {upcomingMatches.length > 0 ? (
                upcomingMatches.map((m) => (
                  <div key={m.id} className="text-xs text-[#F3F7F3]">{m.title}</div>
                ))
              ) : (
                <p className="text-xs text-[#9BA8A0] leading-relaxed">
                  No upcoming fixtures scheduled. The continuous <strong className="text-[#F3F7F3]">demo</strong> match streams 24/7.
                </p>
              )}
            </div>

            {/* Recent Results */}
            <div className="rounded-xl stadium-surface p-5 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold uppercase tracking-wider text-[#F3F7F3] flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#B7F34A]" />
                  Recent Results
                </span>
                <span className="text-[#9BA8A0]">{completedMatches.length}</span>
              </div>
              {completedMatches.length > 0 ? (
                completedMatches.map((m) => (
                  <div key={m.id} className="text-xs text-[#F3F7F3]">{m.title}</div>
                ))
              ) : (
                <p className="text-xs text-[#9BA8A0] leading-relaxed">
                  Completed innings summaries and highlights are archived live inside the Match Centre.
                </p>
              )}
            </div>
          </div>
        </section>

        {/* 3-6. EXPERIENCE, AI INTELLIGENCE, CRICKET ANALYTICS, FAN ZONE */}
        <section id="experience" className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-2xl stadium-surface p-6 space-y-3 hover:border-[#1D603A] transition-colors">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[#102D20] border border-[#1D603A] text-[#B7F34A]">
              <Radio className="h-5 w-5" />
            </div>
            <h3 className="font-score text-2xl font-bold uppercase text-[#F3F7F3]">
              Live Match Experience
            </h3>
            <p className="text-sm text-[#9BA8A0] leading-relaxed">
              Sub-second WebSocket delivery with sequence-numbered balls and automatic missed-ball replay on reconnect—never miss a boundary or wicket.
            </p>
          </div>

          <div className="rounded-2xl stadium-surface p-6 space-y-3 hover:border-[#1D603A] transition-colors">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[#102D20] border border-[#1D603A] text-[#B7F34A]">
              <Bot className="h-5 w-5" />
            </div>
            <h3 className="font-score text-2xl font-bold uppercase text-[#F3F7F3]">
              AI-Powered Match Intelligence
            </h3>
            <p className="text-sm text-[#9BA8A0] leading-relaxed">
              Non-blocking Gemini ball commentary, automated 3-highlight innings summaries, and Ask the Match Q&amp;A strictly grounded in verified PostgreSQL records.
            </p>
          </div>

          <div className="rounded-2xl stadium-surface p-6 space-y-3 hover:border-[#1D603A] transition-colors">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[#102D20] border border-[#1D603A] text-[#B7F34A]">
              <BarChart3 className="h-5 w-5" />
            </div>
            <h3 className="font-score text-2xl font-bold uppercase text-[#F3F7F3]">
              Cricket Analytics
            </h3>
            <p className="text-sm text-[#9BA8A0] leading-relaxed">
              Manhattan &amp; Run Worm charts, live pitch crease positions, partnership splits, win-probability projections, and full batting/bowling scorecards.
            </p>
          </div>

          <div className="rounded-2xl stadium-surface p-6 space-y-3 hover:border-[#1D603A] transition-colors">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[#102D20] border border-[#1D603A] text-[#B7F34A]">
              <MessageSquare className="h-5 w-5" />
            </div>
            <h3 className="font-score text-2xl font-bold uppercase text-[#F3F7F3]">
              Fan Zone &amp; Community
            </h3>
            <p className="text-sm text-[#9BA8A0] leading-relaxed">
              Predict runs per over before lock-in, compete on the live podium leaderboard, and join AI-moderated stadium fan chat (5 msgs/10s).
            </p>
          </div>
        </section>

        {/* CTA Banner */}
        <section className="rounded-2xl pitch-turf-bg border border-[#1D603A]/60 p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#B7F34A]">
              <Sparkles className="h-4 w-4" />
              Ready for Matchday
            </div>
            <h2 className="font-score text-3xl font-bold uppercase text-[#F3F7F3]">
              Step Inside the Live Stadium Broadcast
            </h2>
            <p className="text-sm text-[#9BA8A0]">
              Watch the live demo match, submit your over prediction, and ask the AI anything about the scorecard.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/matches/demo"
              className="inline-flex items-center gap-2 rounded-lg bg-[#B7F34A] px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider text-[#070B09] hover:bg-[#c8f76e]"
            >
              <Target className="h-4 w-4" />
              Open Match Centre
            </Link>
            <Link
              href="/leaderboard"
              className="inline-flex items-center gap-2 rounded-lg border border-[#9BA8A0]/25 bg-[#070B09]/60 px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-[#F3F7F3] hover:border-[#B7F34A]/50"
            >
              <Trophy className="h-4 w-4 text-[#B7F34A]" />
              Leaderboard
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
