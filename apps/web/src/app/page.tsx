'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight, MapPin, Radio } from 'lucide-react';
import { BallDTO, CommentaryDTO, MatchSummaryDTO } from '@krikbuzz/shared';
import { apiFetch, getMatchWsUrl } from '@/lib/api';
import { getCountryFlag } from '@/lib/flags';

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
      {/* Stadium Night Hero */}
      <section className="relative overflow-hidden border-b border-[#9BA8A0]/15">
        <div className="absolute inset-0 z-0">
          <Image
            src="/images/stadium-night.jpg"
            alt="Cricket stadium illuminated by floodlights at night"
            fill
            priority
            sizes="100vw"
            className="object-cover object-center opacity-50"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#070B09]/75 via-[#070B09]/65 to-[#070B09]" />
        </div>

        <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 py-14 sm:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-5">
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#B7F34A]">
              <span className="h-2 w-2 rounded-full bg-[#FF4545] animate-pulse" />
              Live Match Centre
            </div>

            <h1 className="font-score text-5xl sm:text-6xl font-bold tracking-tight text-[#F3F7F3] leading-[0.95] uppercase">
              FEEL EVERY BALL.
              <br />
              <span className="text-[#B7F34A]">LIVE EVERY MOMENT.</span>
            </h1>

            <p className="text-base text-[#9BA8A0] max-w-lg leading-relaxed">
              Ball-by-ball coverage, over predictions, live fan discussion, and match statistics
              computed directly from every delivery.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/matches/demo"
                className="inline-flex items-center gap-2 rounded-md bg-[#B7F34A] px-5 py-2.5 text-xs sm:text-sm font-extrabold uppercase tracking-wider text-[#070B09] hover:bg-[#c8f76e] transition-colors"
              >
                <Radio className="h-4 w-4" />
                Explore Live Matches
              </Link>
              <a
                href="#matchday"
                className="inline-flex items-center gap-2 rounded-md border border-[#F3F7F3]/25 bg-[#0B1711]/85 px-5 py-2.5 text-xs sm:text-sm font-bold uppercase tracking-wider text-[#F3F7F3] hover:border-[#B7F34A]/60 transition-colors"
              >
                Discover the Experience
                <ArrowRight className="h-4 w-4" />
              </a>
            </div>
          </div>

          {/* Featured Live Broadcast Card */}
          <div className="lg:col-span-6">
            <div className="rounded-lg stadium-card p-5 sm:p-6 space-y-4">
              <div className="flex items-start justify-between gap-3 border-b border-[#9BA8A0]/15 pb-3.5">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#B7F34A]">
                      {featured?.tournament || 'Krikbuzz Champions Trophy 2026'}
                    </span>
                    <span className="rounded bg-[#102D20] px-1.5 py-0.5 text-[10px] font-semibold uppercase text-[#9BA8A0]">
                      Simulated Demo
                    </span>
                  </div>
                  <h2 className="text-base font-bold text-[#F3F7F3] mt-1 flex items-center gap-2 flex-wrap">
                    <span>{getCountryFlag(featured?.teamA || 'India')}</span>
                    <span>{featured?.teamA || 'India'}</span>
                    <span className="text-[#9BA8A0] font-normal">vs</span>
                    <span>{getCountryFlag(featured?.teamB || 'Australia')}</span>
                    <span>{featured?.teamB || 'Australia'}</span>
                  </h2>
                  <div className="flex items-center gap-1.5 text-xs text-[#9BA8A0] mt-0.5">
                    <MapPin className="h-3.5 w-3.5" />
                    {featured?.venue || 'Wankhede Stadium, Mumbai'}
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded bg-[#FF4545]/15 border border-[#FF4545]/40 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#FF4545]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#FF4545] animate-pulse" />
                  LIVE
                </span>
              </div>

              {loading ? (
                <div className="py-8 space-y-3 animate-pulse">
                  <div className="h-9 w-40 rounded bg-[#102D20]" />
                  <div className="h-4 w-60 rounded bg-[#102D20]" />
                </div>
              ) : featured?.score ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <div className="text-xs font-semibold uppercase tracking-wider text-[#9BA8A0] flex items-center gap-1.5">
                        <span>Innings {featured.score.inningsNumber} •</span>
                        <span>{getCountryFlag(featured.score.battingTeam)}</span>
                        <span className="text-[#F3F7F3]">{featured.score.battingTeam}</span>
                      </div>
                      <div className="flex items-baseline gap-2.5 mt-0.5">
                        <span className="font-score text-5xl font-bold tabular-nums text-[#F3F7F3]">
                          {featured.score.totalRuns}/{featured.score.wickets}
                        </span>
                        <span className="font-mono text-sm text-[#9BA8A0]">
                          ({featured.score.oversDisplay} ov)
                        </span>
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
                    <div className="rounded border border-[#1D603A]/50 bg-[#102D20]/60 px-3 py-1.5 text-xs text-[#F3F7F3] flex items-center justify-between">
                      <span>Target: <strong>{featured.score.target}</strong></span>
                      {featured.score.requiredRunRate !== null && (
                        <span>Req RR: <strong className="text-[#B7F34A]">{featured.score.requiredRunRate}</strong></span>
                      )}
                    </div>
                  )}

                  <div className="space-y-1.5 pt-2 border-t border-[#9BA8A0]/15">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#9BA8A0]">Recent Deliveries</span>
                      <Link href="/matches/demo" className="font-bold text-[#B7F34A] hover:underline">
                        Open Match Centre →
                      </Link>
                    </div>
                    {recentBalls.length === 0 ? (
                      <p className="text-xs text-[#9BA8A0] py-2">Waiting for next delivery...</p>
                    ) : (
                      <div className="space-y-1.5">
                        {recentBalls.slice(0, 3).map((b) => (
                          <div
                            key={b.id}
                            className="flex items-center justify-between rounded bg-[#070B09]/70 px-3 py-2 text-xs border border-[#9BA8A0]/10"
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
                <div className="py-6 text-sm text-[#9BA8A0]">Connecting to match feed...</div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Editorial Matchday & Capabilities Grid */}
      <div id="matchday" className="mx-auto max-w-7xl px-4 sm:px-6 py-14 grid grid-cols-1 lg:grid-cols-12 gap-10">
        {/* Left: Fixtures Schedule */}
        <section className="lg:col-span-7 space-y-5">
          <div className="flex items-baseline justify-between border-b border-[#9BA8A0]/15 pb-3">
            <h2 className="font-score text-2xl font-bold uppercase tracking-wide text-[#F3F7F3]">
              Matchday Schedule
            </h2>
            <Link href="/matches" className="text-xs font-bold uppercase tracking-wider text-[#B7F34A] hover:underline">
              All Matches →
            </Link>
          </div>

          <div className="divide-y divide-[#9BA8A0]/15 rounded-lg stadium-surface">
            <div className="p-4 flex items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#FF4545]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#FF4545] animate-pulse" />
                  Live Now • Simulated Demo
                </div>
                <Link href="/matches/demo" className="flex items-center gap-2 font-bold text-[#F3F7F3] hover:text-[#B7F34A]">
                  <span>{getCountryFlag(featured?.teamA || 'India')}</span>
                  <span>{featured?.teamA || 'India'}</span>
                  <span className="text-[#9BA8A0] font-normal">vs</span>
                  <span>{getCountryFlag(featured?.teamB || 'Australia')}</span>
                  <span>{featured?.teamB || 'Australia'}</span>
                </Link>
                <div className="text-xs text-[#9BA8A0]">
                  {featured?.venue || 'Wankhede Stadium, Mumbai'}
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="font-score text-2xl font-bold text-[#B7F34A]">
                  {featured?.score ? `${featured.score.totalRuns}/${featured.score.wickets}` : 'LIVE'}
                </div>
                <div className="font-mono text-xs text-[#9BA8A0]">
                  {featured?.score ? `${featured.score.oversDisplay} ov` : ''}
                </div>
              </div>
            </div>

            <div className="p-4 flex items-center justify-between text-xs text-[#9BA8A0]">
              <span className="font-semibold text-[#F3F7F3]">Upcoming Fixtures</span>
              <span>{upcomingMatches.length > 0 ? `${upcomingMatches.length} scheduled` : 'None scheduled — demo runs 24/7'}</span>
            </div>

            <div className="p-4 flex items-center justify-between text-xs text-[#9BA8A0]">
              <span className="font-semibold text-[#F3F7F3]">Recent Results</span>
              <span>{completedMatches.length > 0 ? `${completedMatches.length} completed` : 'Innings summaries archived in Match Centre'}</span>
            </div>
          </div>
        </section>

        {/* Right: Broadcast & Interactive Features (clean editorial list, no icon boxes) */}
        <section className="lg:col-span-5 space-y-5">
          <div className="flex items-baseline justify-between border-b border-[#9BA8A0]/15 pb-3">
            <h2 className="font-score text-2xl font-bold uppercase tracking-wide text-[#F3F7F3]">
              Inside the Broadcast
            </h2>
            <Link href="/leaderboard" className="text-xs font-bold uppercase tracking-wider text-[#B7F34A] hover:underline">
              Leaderboard →
            </Link>
          </div>

          <div className="divide-y divide-[#9BA8A0]/15 rounded-lg stadium-surface">
            <Link href="/matches/demo" className="block p-4 hover:bg-[#102D20]/40 transition-colors">
              <div className="text-sm font-bold text-[#F3F7F3]">Ball-by-Ball &amp; Reconnect Recovery</div>
              <p className="text-xs text-[#9BA8A0] mt-0.5">
                Every delivery is sequenced in PostgreSQL; reconnecting clients recover missed balls in order without duplicates.
              </p>
            </Link>

            <Link href="/matches/demo" className="block p-4 hover:bg-[#102D20]/40 transition-colors">
              <div className="text-sm font-bold text-[#F3F7F3]">Over Predictions &amp; Live Standings</div>
              <p className="text-xs text-[#9BA8A0] mt-0.5">
                Pick 0–5, 6–10, or 11+ runs before each over locks. Earn 10 points for exact calls and 3 for adjacent buckets.
              </p>
            </Link>

            <Link href="/matches/demo" className="block p-4 hover:bg-[#102D20]/40 transition-colors">
              <div className="text-sm font-bold text-[#F3F7F3]">Ask the Match &amp; Commentary</div>
              <p className="text-xs text-[#9BA8A0] mt-0.5">
                Non-blocking commentary per ball and factual Q&amp;A grounded strictly in stored match records.
              </p>
            </Link>

            <Link href="/matches/demo" className="block p-4 hover:bg-[#102D20]/40 transition-colors">
              <div className="text-sm font-bold text-[#F3F7F3]">Moderated Stadium Chat</div>
              <p className="text-xs text-[#9BA8A0] mt-0.5">
                Real-time match discussion protected by a 5-messages-per-10s rate limit and automated moderation.
              </p>
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
