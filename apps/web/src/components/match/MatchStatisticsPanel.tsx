'use client';

import React, { useMemo } from 'react';
import {
  BallDTO,
  BattingStatDTO,
  BowlingStatDTO,
  ScoreSnapshotDTO,
} from '@krikbuzz/shared';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  AreaChart,
  Area,
  CartesianGrid,
} from 'recharts';
import { Activity, BarChart3, Info, Users } from 'lucide-react';
import { RunRateChart } from './RunRateChart';

interface MatchStatisticsPanelProps {
  balls: BallDTO[];
  score: ScoreSnapshotDTO | null;
  battingStats: BattingStatDTO[];
  bowlingStats: BowlingStatDTO[];
}

/**
 * Computes a transparent, deterministic win-probability estimate from
 * persisted score/over/wicket state (2nd innings) or projected par score (1st innings).
 */
function computeWinProbabilitySeries(balls: BallDTO[], score: ScoreSnapshotDTO | null) {
  if (!score) return [];
  const innBalls = balls.filter((b) => b.inningsNumber === score.inningsNumber);
  const byOver = new Map<number, { over: number; runs: number; wickets: number }>();

  let cumRuns = 0;
  let cumWickets = 0;

  for (const b of innBalls) {
    cumRuns += b.totalRuns;
    if (b.isWicket) cumWickets += 1;
    byOver.set(b.overNumber, { over: b.overNumber, runs: cumRuns, wickets: cumWickets });
  }

  return Array.from(byOver.values())
    .sort((a, b) => a.over - b.over)
    .map((pt) => {
      let battingWinPct = 50;
      if (score.target !== null) {
        const oversLeft = Math.max(0.1, score.maxOvers - pt.over);
        const runsNeeded = Math.max(0, score.target - pt.runs);
        const reqRR = runsNeeded / oversLeft;
        const currRR = pt.runs / Math.max(1, pt.over);
        const wicketPenalty = pt.wickets * 4.5;
        const raw = 55 + (currRR - reqRR) * 7 - wicketPenalty;
        battingWinPct = Math.max(5, Math.min(95, Math.round(raw)));
      } else {
        const currRR = pt.runs / Math.max(1, pt.over);
        const parRR = 8.2;
        const wicketPenalty = pt.wickets * 3.5;
        const raw = 50 + (currRR - parRR) * 6 - wicketPenalty;
        battingWinPct = Math.max(10, Math.min(90, Math.round(raw)));
      }

      return {
        over: `Ov ${pt.over}`,
        battingWinPct,
        bowlingWinPct: 100 - battingWinPct,
      };
    });
}

export function MatchStatisticsPanel({
  balls,
  score,
  battingStats,
  bowlingStats,
}: MatchStatisticsPanelProps) {
  const winProbSeries = useMemo(() => computeWinProbabilitySeries(balls, score), [balls, score]);
  const latestWinProb = winProbSeries[winProbSeries.length - 1] ?? {
    battingWinPct: 50,
    bowlingWinPct: 50,
  };

  const activeBatters = useMemo(
    () => battingStats.filter((b) => b.isAtCrease && !b.isOut),
    [battingStats]
  );

  const partnershipTotal = activeBatters.reduce((sum, b) => sum + b.runs, 0);

  const batterComparison = useMemo(
    () =>
      battingStats
        .filter((b) => b.balls > 0)
        .sort((a, b) => b.runs - a.runs)
        .slice(0, 5)
        .map((b) => ({
          name: b.playerName.split(' ').slice(-1)[0],
          runs: b.runs,
          strikeRate: Math.round(b.strikeRate),
        })),
    [battingStats]
  );

  const deliveryMix = useMemo(() => {
    if (!score) return { dots: 0, singles: 0, fours: 0, sixes: 0, extras: 0 };
    const innBalls = balls.filter((b) => b.inningsNumber === score.inningsNumber);
    let dots = 0;
    let singles = 0;
    let fours = 0;
    let sixes = 0;
    let extras = 0;
    for (const b of innBalls) {
      if (b.extraType !== 'NONE') extras += 1;
      else if (b.isSix) sixes += 1;
      else if (b.isFour) fours += 1;
      else if (b.totalRuns === 0) dots += 1;
      else singles += 1;
    }
    return { dots, singles, fours, sixes, extras };
  }, [balls, score]);

  const topBowlers = useMemo(
    () =>
      bowlingStats
        .filter((b) => b.overs > 0 || b.ballsInOver > 0)
        .sort((a, b) => b.wickets - a.wickets || a.economy - b.economy)
        .slice(0, 4),
    [bowlingStats]
  );

  return (
    <div className="space-y-6">
      {/* Win Probability Projection */}
      <div className="rounded-xl border border-white/10 bg-[#0b121c] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-emerald-400" />
            <h3 className="text-sm font-bold text-white">Win Probability Estimator</h3>
          </div>
          <span className="text-[11px] text-slate-400">
            Live model from persisted runs, wickets &amp; overs
          </span>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className="text-sky-300">
              {score?.battingTeam || 'Batting'} {latestWinProb.battingWinPct}%
            </span>
            <span className="text-amber-300">
              {score?.bowlingTeam || 'Bowling'} {latestWinProb.bowlingWinPct}%
            </span>
          </div>
          <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="bg-sky-500 transition-all duration-500"
              style={{ width: `${latestWinProb.battingWinPct}%` }}
            />
            <div
              className="bg-amber-400 transition-all duration-500"
              style={{ width: `${latestWinProb.bowlingWinPct}%` }}
            />
          </div>
        </div>

        {winProbSeries.length > 1 && (
          <div className="h-40 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={winProbSeries} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                <XAxis dataKey="over" stroke="#64748b" fontSize={11} tickLine={false} />
                <YAxis domain={[0, 100]} stroke="#64748b" fontSize={11} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0b121c',
                    borderColor: '#334155',
                    borderRadius: '0.5rem',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="battingWinPct"
                  name={`${score?.battingTeam || 'Batting'} %`}
                  stroke="#38bdf8"
                  fill="#0ea5e9"
                  fillOpacity={0.18}
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Over-by-Over Progression (Manhattan + Worm) */}
      <div className="rounded-xl border border-white/10 bg-[#0b121c] p-5 space-y-3">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-emerald-400" />
          <h3 className="text-sm font-bold text-white">Over-by-Over Run Progression</h3>
        </div>
        <RunRateChart balls={balls} currentInnings={score?.inningsNumber ?? 1} />
      </div>

      {/* Partnership & Player Performance Comparison */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-xl border border-white/10 bg-[#0b121c] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-emerald-400" />
              <h3 className="text-sm font-bold text-white">Active Crease Split</h3>
            </div>
            <span className="font-mono text-xs font-bold text-emerald-400">
              Combined {partnershipTotal} runs
            </span>
          </div>

          {activeBatters.length === 0 ? (
            <p className="text-xs text-slate-500">No active batters at the crease.</p>
          ) : (
            <div className="space-y-3">
              {activeBatters.slice(0, 2).map((b) => {
                const pct = partnershipTotal > 0 ? Math.round((b.runs / partnershipTotal) * 100) : 50;
                return (
                  <div key={b.id} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-white">
                        {b.playerName} {b.isOnStrike && <span className="text-emerald-400">*</span>}
                      </span>
                      <span className="font-mono text-slate-300">
                        {b.runs} ({b.balls}) • SR {b.strikeRate.toFixed(0)}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-emerald-500 transition-all duration-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {topBowlers.length > 0 && (
            <div className="pt-3 border-t border-white/10 space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Bowling Impact
              </div>
              {topBowlers.map((bw) => (
                <div key={bw.id} className="flex items-center justify-between text-xs">
                  <span className="text-slate-200">{bw.playerName}</span>
                  <span className="font-mono text-slate-300">
                    <strong className="text-emerald-400">{bw.wickets}W</strong> • {bw.runsConceded}R ({bw.overs}.{bw.ballsInOver}) • Econ {bw.economy.toFixed(1)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-white/10 bg-[#0b121c] p-5 space-y-3">
          <h3 className="text-sm font-bold text-white">Top Batters Comparison</h3>
          {batterComparison.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">No batter data yet.</p>
          ) : (
            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={batterComparison} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                  <XAxis dataKey="name" stroke="#64748b" fontSize={11} tickLine={false} />
                  <YAxis stroke="#64748b" fontSize={11} tickLine={false} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0b121c',
                      borderColor: '#334155',
                      borderRadius: '0.5rem',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="runs" name="Runs" fill="#38bdf8" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Wagon Wheel & Bowling Pitch Map (Honest Telemetry Status) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-xl border border-white/10 bg-[#0b121c] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white">Wagon Wheel &amp; Boundary Mix</h3>
            <span className="inline-flex items-center gap-1 rounded bg-white/5 px-2 py-0.5 text-[10px] text-slate-400">
              <Info className="h-3 w-3" />
              No shot-angle telemetry
            </span>
          </div>
          <div className="flex items-center gap-5">
            <svg viewBox="0 0 120 120" className="h-28 w-28 shrink-0" aria-label="Cricket field diagram">
              <circle cx="60" cy="60" r="56" fill="#0b1f16" stroke="#1e3a2f" strokeWidth="2" />
              <circle cx="60" cy="60" r="32" fill="none" stroke="#1e3a2f" strokeDasharray="3 3" strokeWidth="1" />
              <rect x="55" y="45" width="10" height="30" rx="2" fill="#786342" opacity="0.65" />
            </svg>
            <div className="space-y-1.5 text-xs flex-1">
              <div className="flex justify-between"><span className="text-slate-400">Dots</span><strong className="font-mono text-white">{deliveryMix.dots}</strong></div>
              <div className="flex justify-between"><span className="text-slate-400">1s–3s</span><strong className="font-mono text-white">{deliveryMix.singles}</strong></div>
              <div className="flex justify-between"><span className="text-emerald-400">Fours (4s)</span><strong className="font-mono text-emerald-300">{deliveryMix.fours}</strong></div>
              <div className="flex justify-between"><span className="text-amber-400">Sixes (6s)</span><strong className="font-mono text-amber-300">{deliveryMix.sixes}</strong></div>
              <p className="text-[10px] text-slate-500 pt-1">
                Shot-angle coordinates are not stored by the simulator; real boundary counts are shown.
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-white/10 bg-[#0b121c] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white">Bowling Pitch Map</h3>
            <span className="inline-flex items-center gap-1 rounded bg-white/5 px-2 py-0.5 text-[10px] text-slate-400">
              <Info className="h-3 w-3" />
              No Hawk-Eye coordinates
            </span>
          </div>
          <div className="flex items-center gap-5">
            <svg viewBox="0 0 80 120" className="h-28 w-20 shrink-0" aria-label="Cricket pitch diagram">
              <rect x="10" y="6" width="60" height="108" rx="4" fill="#1b2a1e" stroke="#2d4733" strokeWidth="1.5" />
              <line x1="10" y1="22" x2="70" y2="22" stroke="#94a3b8" strokeWidth="1" opacity="0.5" />
              <line x1="10" y1="98" x2="70" y2="98" stroke="#94a3b8" strokeWidth="1" opacity="0.5" />
              <line x1="10" y1="55" x2="70" y2="55" stroke="#22c55e" strokeDasharray="2 2" strokeWidth="1" opacity="0.5" />
            </svg>
            <div className="space-y-1.5 text-xs flex-1">
              <div className="flex justify-between"><span className="text-slate-400">Legal Balls</span><strong className="font-mono text-white">{(score?.overs ?? 0) * 6 + (score?.ballsInOver ?? 0)}</strong></div>
              <div className="flex justify-between"><span className="text-sky-400">Extras (Wd/Nb)</span><strong className="font-mono text-sky-300">{deliveryMix.extras}</strong></div>
              <div className="flex justify-between"><span className="text-rose-400">Wickets</span><strong className="font-mono text-rose-300">{score?.wickets ?? 0}</strong></div>
              <p className="text-[10px] text-slate-500 pt-1">
                Ball-bounce line/length telemetry is unavailable in the current feed; verified delivery totals are shown.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
