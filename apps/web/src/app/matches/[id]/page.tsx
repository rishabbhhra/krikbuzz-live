'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import { MapPin, RefreshCw, Wifi, WifiOff } from 'lucide-react';
import {
  BallDTO,
  BattingStatDTO,
  BowlingStatDTO,
  ChatMessageDTO,
  CommentaryDTO,
  InningsSummaryDTO,
  LeaderboardEntryDTO,
  PredictionDTO,
  ScoreSnapshotDTO,
} from '@krikbuzz/shared';
import { useAuth } from '@/context/AuthContext';
import { apiFetch, getMatchWsUrl } from '@/lib/api';
import { PredictionPanel } from '@/components/match/PredictionPanel';
import { LeaderboardPanel } from '@/components/match/LeaderboardPanel';
import { FanChatPanel } from '@/components/match/FanChatPanel';
import { AskMatchPanel } from '@/components/match/AskMatchPanel';
import { RunRateChart } from '@/components/match/RunRateChart';
import { MatchStatisticsPanel } from '@/components/match/MatchStatisticsPanel';
import { MiniCricketPitch } from '@/components/match/MiniCricketPitch';
import { getCountryFlag } from '@/lib/flags';

type BallWithCommentary = BallDTO & { commentary?: CommentaryDTO | null };

interface MatchHeaderInfo {
  id: string;
  title: string;
  tournament: string;
  venue: string;
  teamA: string;
  teamAShort: string;
  teamB: string;
  teamBShort: string;
  status: string;
  currentInnings: number;
  maxOvers: number;
  latestSeq: number;
}

type WsStatus = 'connecting' | 'connected' | 'reconnecting' | 'disconnected';
type MatchTab = 'overview' | 'commentary' | 'scorecard' | 'statistics' | 'ai' | 'fanzone';

const TABS: Array<{ id: MatchTab; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'commentary', label: 'Commentary' },
  { id: 'scorecard', label: 'Scorecard' },
  { id: 'statistics', label: 'Statistics' },
  { id: 'ai', label: 'AI Insights' },
  { id: 'fanzone', label: 'Fan Zone' },
];

export default function MatchCentrePage() {
  const params = useParams<{ id: string }>();
  const matchId = params.id || 'demo';
  const { user } = useAuth();

  const [match, setMatch] = useState<MatchHeaderInfo | null>(null);
  const [score, setScore] = useState<ScoreSnapshotDTO | null>(null);
  const [battingStats, setBattingStats] = useState<BattingStatDTO[]>([]);
  const [bowlingStats, setBowlingStats] = useState<BowlingStatDTO[]>([]);
  const [balls, setBalls] = useState<BallWithCommentary[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntryDTO[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessageDTO[]>([]);
  const [myPredictions, setMyPredictions] = useState<PredictionDTO[]>([]);
  const [inningsSummaries, setInningsSummaries] = useState<InningsSummaryDTO[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [wsStatus, setWsStatus] = useState<WsStatus>('connecting');
  const [latestSeq, setLatestSeq] = useState<number>(0);
  const [replayedNotice, setReplayedNotice] = useState<number | null>(null);
  const [eventFlash, setEventFlash] = useState<{ label: string; tone: 'four' | 'six' | 'wicket' } | null>(null);
  const [activeTab, setActiveTab] = useState<MatchTab>('overview');
  const [showStickyTicker, setShowStickyTicker] = useState(false);

  const lastSeqRef = useRef<number>(0);
  const reconnectAttemptRef = useRef<number>(0);
  const userRef = useRef(user);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  useEffect(() => {
    const onScroll = () => setShowStickyTicker(window.scrollY > 240);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const loadMatchData = useCallback(async () => {
    try {
      setError(null);
      const [matchRes, ballsRes, lbRes, chatRes] = await Promise.all([
        apiFetch<{
          match: MatchHeaderInfo;
          score: ScoreSnapshotDTO | null;
          battingStats: BattingStatDTO[];
          bowlingStats: BowlingStatDTO[];
          inningsSummaries?: InningsSummaryDTO[];
        }>(`/api/matches/${matchId}`),
        apiFetch<{ balls: BallWithCommentary[] }>(`/api/matches/${matchId}/balls?since=0`),
        apiFetch<{ leaderboard: LeaderboardEntryDTO[] }>(`/api/matches/${matchId}/leaderboard`),
        apiFetch<{ messages: ChatMessageDTO[] }>(`/api/matches/${matchId}/chat`),
      ]);

      setMatch(matchRes.match);
      setScore(matchRes.score);
      setBattingStats(matchRes.battingStats);
      setBowlingStats(matchRes.bowlingStats);
      setInningsSummaries(matchRes.inningsSummaries ?? []);
      setBalls(ballsRes.balls);
      setLeaderboard(lbRes.leaderboard);
      setChatMessages(chatRes.messages);

      const maxBallSeq = ballsRes.balls[ballsRes.balls.length - 1]?.seq ?? matchRes.match.latestSeq ?? 0;
      lastSeqRef.current = maxBallSeq;
      setLatestSeq(maxBallSeq);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load match data.');
    } finally {
      setLoading(false);
    }
  }, [matchId]);

  useEffect(() => {
    void loadMatchData();
  }, [loadMatchData]);

  useEffect(() => {
    if (!user) {
      setMyPredictions([]);
      return;
    }
    apiFetch<{ predictions: PredictionDTO[] }>(`/api/matches/${matchId}/predictions/me`)
      .then((res) => setMyPredictions(res.predictions))
      .catch(() => {});
  }, [matchId, user]);

  // Resilient WebSocket connection with missed-ball recovery via ?since=<seq>
  useEffect(() => {
    if (loading) return;
    let unmounted = false;
    let ws: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    const connect = () => {
      if (unmounted) return;
      setWsStatus(reconnectAttemptRef.current > 0 ? 'reconnecting' : 'connecting');

      const url = getMatchWsUrl(matchId, lastSeqRef.current);
      ws = new WebSocket(url);

      ws.onopen = () => {
        if (unmounted) return;
        reconnectAttemptRef.current = 0;
        setWsStatus('connected');
      };

      ws.onmessage = (ev) => {
        try {
          const data = JSON.parse(ev.data);

          if (data.type === 'connected') {
            if (data.replayedCount > 0) {
              setReplayedNotice(data.replayedCount);
              setTimeout(() => setReplayedNotice(null), 5000);
            }
            return;
          }

          if (data.type === 'ball') {
            if (data.seq <= lastSeqRef.current) return;
            lastSeqRef.current = data.seq;
            setLatestSeq(data.seq);

            if (data.ball.isWicket) {
              setEventFlash({ label: 'WICKET!', tone: 'wicket' });
              setTimeout(() => setEventFlash(null), 2400);
            } else if (data.ball.isSix) {
              setEventFlash({ label: 'MAXIMUM 6!', tone: 'six' });
              setTimeout(() => setEventFlash(null), 2400);
            } else if (data.ball.isFour) {
              setEventFlash({ label: 'FOUR!', tone: 'four' });
              setTimeout(() => setEventFlash(null), 2400);
            }

            setScore(data.score);
            if (data.battingStats) setBattingStats(data.battingStats);
            if (data.bowlingStats) setBowlingStats(data.bowlingStats);

            setBalls((prev) => {
              if (prev.some((b) => b.seq === data.seq)) return prev;
              return [...prev, { ...data.ball, commentary: data.commentary }].slice(-250);
            });
            return;
          }

          if (data.type === 'commentary_update') {
            setBalls((prev) =>
              prev.map((b) => (b.id === data.ballId ? { ...b, commentary: data.commentary } : b))
            );
            return;
          }

          if (data.type === 'chat') {
            setChatMessages((prev) => {
              if (prev.some((m) => m.id === data.message.id)) return prev;
              return [...prev, data.message].slice(-100);
            });
            return;
          }

          if (data.type === 'leaderboard') {
            setLeaderboard(data.entries);
            if (userRef.current) {
              apiFetch<{ predictions: PredictionDTO[] }>(`/api/matches/${matchId}/predictions/me`)
                .then((res) => setMyPredictions(res.predictions))
                .catch(() => {});
            }
            return;
          }

          if (data.type === 'innings_summary') {
            setInningsSummaries((prev) => {
              const filtered = prev.filter((s) => s.inningsNumber !== data.summary.inningsNumber);
              return [...filtered, data.summary].sort((a, b) => a.inningsNumber - b.inningsNumber);
            });
          }
        } catch {
          // ignore malformed event
        }
      };

      ws.onclose = () => {
        if (unmounted) return;
        setWsStatus('reconnecting');
        const delay = Math.min(8000, 1000 * Math.pow(1.5, reconnectAttemptRef.current));
        reconnectAttemptRef.current += 1;
        reconnectTimer = setTimeout(connect, delay);
      };

      ws.onerror = () => {
        ws?.close();
      };
    };

    connect();

    return () => {
      unmounted = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      ws?.close();
    };
  }, [loading, matchId]);

  const recentOvers = useMemo(() => {
    if (!score) return [];
    const currentInningsBalls = balls.filter((b) => b.inningsNumber === score.inningsNumber);
    const overMap = new Map<number, BallWithCommentary[]>();
    for (const b of currentInningsBalls) {
      const list = overMap.get(b.overNumber) ?? [];
      list.push(b);
      overMap.set(b.overNumber, list);
    }
    return Array.from(overMap.entries())
      .sort((a, b) => b[0] - a[0])
      .slice(0, 4);
  }, [balls, score]);

  const reversedBalls = useMemo(() => [...balls].reverse().slice(0, 50), [balls]);
  const activeBatters = useMemo(() => battingStats.filter((b) => b.isAtCrease && !b.isOut), [battingStats]);
  const currentBowler = useMemo(() => bowlingStats.find((b) => b.isCurrentBowler) ?? null, [bowlingStats]);

  const isIndiaBatting = score?.battingTeam?.toLowerCase().includes('india') ?? true;
  const teamAccentBorder = isIndiaBatting ? 'border-l-sky-400' : 'border-l-amber-400';

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 sm:px-6 py-8 space-y-6 animate-pulse">
        <div className="h-44 rounded-2xl bg-white/5 border border-white/10" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 h-96 rounded-2xl bg-white/5 border border-white/10" />
          <div className="lg:col-span-4 h-96 rounded-2xl bg-white/5 border border-white/10" />
        </div>
      </div>
    );
  }

  if (error || !match) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center space-y-4">
        <h1 className="text-xl font-bold text-white">Unable to load match</h1>
        <p className="text-sm text-slate-400">{error || 'Match not found.'}</p>
        <button
          type="button"
          onClick={() => void loadMatchData()}
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500"
        >
          <RefreshCw className="h-4 w-4" />
          Retry
        </button>
      </div>
    );
  }

  const renderCommentaryCard = (limit = 40) => (
    <div className="rounded-lg stadium-surface p-5 space-y-4">
      <div className="flex items-center justify-between border-b border-[#9BA8A0]/15 pb-3">
        <h2 className="text-sm font-bold uppercase tracking-wider text-[#F3F7F3]">
          Ball-by-Ball Commentary
        </h2>
        <span className="text-[11px] font-mono text-[#9BA8A0]">
          {reversedBalls.length} deliveries shown
        </span>
      </div>

      {reversedBalls.length === 0 ? (
        <p className="text-xs text-slate-500 py-4">Waiting for the first delivery...</p>
      ) : (
        <div className="space-y-2.5 max-h-[520px] overflow-y-auto pr-1">
          {reversedBalls.slice(0, limit).map((b) => (
            <div
              key={b.id}
              className="flex items-start gap-3 rounded-lg border border-white/5 bg-black/30 p-3 text-xs hover:border-white/15 transition-colors"
            >
              <div className="shrink-0 space-y-1 text-center w-12">
                <div className="font-mono font-semibold text-slate-300">
                  {b.overNumber - 1}.{b.ballNumber}
                </div>
                <div
                  className={`rounded px-1.5 py-0.5 font-mono text-[11px] font-bold ${
                    b.isWicket
                      ? 'bg-rose-500/20 text-rose-300'
                      : b.isSix
                      ? 'bg-amber-500/20 text-amber-300'
                      : b.isFour
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-white/10 text-slate-300'
                  }`}
                >
                  {b.isWicket
                    ? 'OUT'
                    : b.extraType === 'WIDE'
                    ? 'WD'
                    : b.extraType === 'NO_BALL'
                    ? 'NB'
                    : `${b.totalRuns}r`}
                </div>
              </div>
              <div className="flex-1 space-y-1">
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span>
                    <strong className="text-slate-200">{b.bowlerName}</strong> to{' '}
                    <strong className="text-slate-200">{b.batterName}</strong>
                  </span>
                  <span className="font-mono">
                    {new Date(b.createdAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                    })}
                  </span>
                </div>
                <p className="text-slate-200 leading-relaxed">
                  {b.commentary?.text || 'Generating AI commentary...'}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  const renderScorecards = () => (
    <div className="space-y-5">
      <div className="rounded-lg stadium-surface p-5 space-y-3">
        <div className="flex items-center justify-between border-b border-[#9BA8A0]/15 pb-2.5">
          <h2 className="text-sm font-bold uppercase tracking-wider text-[#F3F7F3] flex items-center gap-2">
            <span>{getCountryFlag(score?.battingTeam)}</span>
            <span>{score?.battingTeam} Batting</span>
          </h2>
          <span className="font-mono text-xs font-semibold text-[#B7F34A]">
            {score?.totalRuns}/{score?.wickets} ({score?.oversDisplay} ov)
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-white/10 text-[11px] uppercase text-slate-400">
                <th className="py-2 pr-3">Batter</th>
                <th className="py-2 px-2 text-right">R</th>
                <th className="py-2 px-2 text-right">B</th>
                <th className="py-2 px-2 text-right">4s</th>
                <th className="py-2 px-2 text-right">6s</th>
                <th className="py-2 pl-2 text-right">SR</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {battingStats
                .filter((b) => b.balls > 0 || b.isAtCrease || b.isOut)
                .map((b) => (
                  <tr key={b.id} className={b.isAtCrease ? 'bg-emerald-950/25' : ''}>
                    <td className="py-2.5 pr-3">
                      <div className="font-medium text-white flex items-center gap-1.5">
                        <span>{b.playerName}</span>
                        {b.isOnStrike && (
                          <span className="text-lime-400 font-bold" title="On strike">*</span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {b.isOut ? b.dismissalText : b.isAtCrease ? 'not out' : ''}
                      </div>
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono font-bold tabular-nums text-white">{b.runs}</td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-300">{b.balls}</td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-300">{b.fours}</td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-300">{b.sixes}</td>
                    <td className="py-2.5 pl-2 text-right font-mono tabular-nums text-slate-400">
                      {b.strikeRate.toFixed(1)}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-lg stadium-surface p-5 space-y-3">
        <div className="flex items-center justify-between border-b border-[#9BA8A0]/15 pb-2.5">
          <h2 className="text-sm font-bold uppercase tracking-wider text-[#F3F7F3] flex items-center gap-2">
            <span>{getCountryFlag(score?.bowlingTeam)}</span>
            <span>{score?.bowlingTeam} Bowling</span>
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-white/10 text-[11px] uppercase text-slate-400">
                <th className="py-2 pr-3">Bowler</th>
                <th className="py-2 px-2 text-right">O</th>
                <th className="py-2 px-2 text-right">M</th>
                <th className="py-2 px-2 text-right">R</th>
                <th className="py-2 px-2 text-right">W</th>
                <th className="py-2 pl-2 text-right">Econ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {bowlingStats
                .filter((b) => b.overs > 0 || b.ballsInOver > 0 || b.isCurrentBowler)
                .map((b) => (
                  <tr key={b.id} className={b.isCurrentBowler ? 'bg-emerald-950/25' : ''}>
                    <td className="py-2.5 pr-3 font-medium text-white">
                      {b.playerName} {b.isCurrentBowler && <span className="text-lime-400">*</span>}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-300">
                      {b.overs}.{b.ballsInOver}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-400">{b.maidens}</td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-300">{b.runsConceded}</td>
                    <td className="py-2.5 px-2 text-right font-mono font-bold tabular-nums text-emerald-400">
                      {b.wickets}
                    </td>
                    <td className="py-2.5 pl-2 text-right font-mono tabular-nums text-slate-400">
                      {b.economy.toFixed(2)}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );

  return (
    <div className="relative min-h-[calc(100vh-4rem)] broadcast-pitch-bg overflow-hidden">
      {/* Subtle Cricket Field, Crease & Broadcast Graphic Backdrop */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMin slice"
        className="pointer-events-none fixed inset-0 z-0 h-full w-full opacity-[0.14]"
      >
        {/* Outer Boundary & 30-Yard Inner Circle */}
        <circle cx="720" cy="420" r="520" fill="none" stroke="#B7F34A" strokeWidth="1" strokeDasharray="6 10" />
        <ellipse cx="720" cy="420" rx="280" ry="240" fill="none" stroke="#9BA8A0" strokeWidth="1" strokeDasharray="4 6" />
        {/* 22-Yard Pitch Rectangle */}
        <rect x="676" y="290" width="88" height="260" fill="#1D603A" fillOpacity="0.25" stroke="#9BA8A0" strokeWidth="1" />
        {/* Popping & Bowling Creases */}
        <line x1="654" y1="322" x2="786" y2="322" stroke="#F3F7F3" strokeWidth="1.2" />
        <line x1="666" y1="306" x2="774" y2="306" stroke="#9BA8A0" strokeWidth="0.9" />
        <line x1="654" y1="518" x2="786" y2="518" stroke="#F3F7F3" strokeWidth="1.2" />
        <line x1="666" y1="534" x2="774" y2="534" stroke="#9BA8A0" strokeWidth="0.9" />
        {/* Broadcast Axis & Corner Framing Marks */}
        <line x1="0" y1="420" x2="180" y2="420" stroke="#9BA8A0" strokeWidth="0.75" />
        <line x1="1260" y1="420" x2="1440" y2="420" stroke="#9BA8A0" strokeWidth="0.75" />
        <path d="M 48 80 L 48 48 L 80 48" fill="none" stroke="#B7F34A" strokeWidth="1.2" />
        <path d="M 1392 80 L 1392 48 L 1360 48" fill="none" stroke="#B7F34A" strokeWidth="1.2" />
      </svg>

      <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 py-6 pb-20 space-y-6">
      {/* Bottom Sticky Lower-Third Broadcast Ticker */}
      {showStickyTicker && score && (
        <div className={`fixed bottom-0 inset-x-0 z-30 border-t border-[#9BA8A0]/20 border-l-4 ${teamAccentBorder} bg-[#070B09]/95`}>
          <div className="mx-auto flex max-w-7xl items-center justify-between px-4 sm:px-6 py-2.5 text-xs">
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1.5 font-bold text-[#F3F7F3] uppercase tracking-wider">
                <span className="h-1.5 w-1.5 rounded-full bg-[#FF4545] animate-pulse" />
                <span>{getCountryFlag(score.battingTeam)}</span>
                <span>{score.battingTeam}</span>
              </span>
              <span className="font-mono font-extrabold tabular-nums text-white text-sm">
                {score.totalRuns}/{score.wickets}
              </span>
              <span className="font-mono tabular-nums text-slate-400">({score.oversDisplay} ov)</span>
              <span className="hidden sm:inline text-slate-400">• CRR <strong className="text-slate-200">{score.runRate.toFixed(2)}</strong></span>
              {score.target !== null && (
                <span className="hidden md:inline text-amber-300">• Target {score.target}</span>
              )}
            </div>
            <div className="flex items-center gap-2.5 text-slate-300">
              {reversedBalls[0] && (
                <span className="hidden md:inline text-slate-400">
                  Last: <strong className="text-white">{reversedBalls[0].isWicket ? 'W' : reversedBalls[0].totalRuns}</strong>
                </span>
              )}
              <span className="rounded bg-white/10 px-2 py-0.5 font-mono text-[10px] text-slate-200">
                seq #{latestSeq}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Stadium Broadcast Match Header */}
      <section className="relative overflow-hidden rounded-lg border border-[#1D603A]/80 bg-[#0B1711]/90 p-5 sm:p-6 space-y-5">
        {/* Faint Broadcast Crease & Field-Ring Graphic inside Header */}
        <svg
          aria-hidden="true"
          viewBox="0 0 600 220"
          className="pointer-events-none absolute right-0 top-0 h-full w-auto opacity-[0.14]"
        >
          <circle cx="430" cy="110" r="145" fill="none" stroke="#9BA8A0" strokeWidth="1" strokeDasharray="5 7" />
          <ellipse cx="430" cy="110" rx="85" ry="70" fill="none" stroke="#B7F34A" strokeWidth="1" strokeDasharray="3 5" />
          <rect x="406" y="65" width="48" height="90" fill="#1D603A" fillOpacity="0.35" stroke="#F3F7F3" strokeWidth="0.9" />
          <line x1="396" y1="78" x2="464" y2="78" stroke="#F3F7F3" strokeWidth="1.2" />
          <line x1="396" y1="142" x2="464" y2="142" stroke="#F3F7F3" strokeWidth="1.2" />
        </svg>
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 border-b border-[#9BA8A0]/15 pb-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
              <span className="font-bold text-emerald-400 uppercase tracking-wider">
                {match.tournament}
              </span>
              {match.id === 'demo' && (
                <span className="rounded border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-200">
                  Simulated Demo Match
                </span>
              )}
              <span>•</span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" />
                {match.venue}
              </span>
            </div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="text-xl leading-none" aria-hidden="true">{getCountryFlag(match.teamA)}</span>
              <h1 className="font-score text-2xl sm:text-3xl font-bold tracking-tight text-[#F3F7F3] uppercase">
                {match.teamA} <span className="text-[#9BA8A0] font-normal">vs</span> {match.teamB}
              </h1>
              <span className="text-xl leading-none" aria-hidden="true">{getCountryFlag(match.teamB)}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {latestSeq > 0 && (
              <span className="rounded-md border border-white/10 bg-black/40 px-2.5 py-1 font-mono text-[11px] text-slate-300">
                seq #{latestSeq}
              </span>
            )}
            {replayedNotice !== null && (
              <span className="rounded-md bg-sky-500/15 border border-sky-500/30 px-2.5 py-1 text-[11px] font-medium text-sky-300">
                Recovered {replayedNotice} missed ball(s)
              </span>
            )}
            <span
              className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider border ${
                wsStatus === 'connected'
                  ? 'bg-[#FF4545]/15 border-[#FF4545]/50 text-[#FF4545]'
                  : wsStatus === 'reconnecting'
                  ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                  : 'bg-rose-500/15 border-rose-500/40 text-rose-300'
              }`}
            >
              {wsStatus === 'connected' ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
              {wsStatus === 'connected' ? 'LIVE' : wsStatus === 'reconnecting' ? 'Reconnecting...' : 'Connecting...'}
            </span>
          </div>
        </div>

        {score && (
          <div className="relative z-10 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
            <div className="md:col-span-7 space-y-1.5">
              <div className="text-xs font-semibold uppercase tracking-wider text-[#9BA8A0] flex items-center gap-1.5">
                <span>Innings {score.inningsNumber}</span>
                <span>•</span>
                <span>{getCountryFlag(score.battingTeam)}</span>
                <span className="text-[#B7F34A]">{score.battingTeam}</span>
                <span>batting vs</span>
                <span>{getCountryFlag(score.bowlingTeam)}</span>
                <span>{score.bowlingTeam}</span>
              </div>
              <div className="flex items-baseline gap-3.5 flex-wrap">
                <span className="font-score text-5xl sm:text-6xl font-bold tabular-nums text-[#F3F7F3] tracking-tight">
                  {score.totalRuns}/{score.wickets}
                </span>
                <span className="font-mono text-lg sm:text-xl font-medium tabular-nums text-slate-400">
                  ({score.oversDisplay} / {score.maxOvers} ov)
                </span>
                {eventFlash && (
                  <span
                    className={`animate-flash-event rounded-md px-3 py-1 text-xs font-extrabold uppercase tracking-wider border ${
                      eventFlash.tone === 'wicket'
                        ? 'bg-rose-500/20 border-rose-500/60 text-rose-300'
                        : eventFlash.tone === 'six'
                        ? 'bg-amber-500/20 border-amber-500/60 text-amber-300'
                        : 'bg-emerald-500/20 border-emerald-500/60 text-emerald-300'
                    }`}
                  >
                    {eventFlash.label}
                  </span>
                )}
              </div>
              {reversedBalls[0] && (
                <div className="text-xs text-slate-400 pt-0.5">
                  Latest ball ({reversedBalls[0].overNumber - 1}.{reversedBalls[0].ballNumber}):{' '}
                  <span className="text-slate-200 font-medium">
                    {reversedBalls[0].bowlerName} to {reversedBalls[0].batterName} —{' '}
                    {reversedBalls[0].isWicket
                      ? `WICKET (${reversedBalls[0].wicketType})`
                      : reversedBalls[0].extraType !== 'NONE'
                      ? `${reversedBalls[0].totalRuns} (${reversedBalls[0].extraType})`
                      : `${reversedBalls[0].totalRuns} run(s)`}
                  </span>
                </div>
              )}
            </div>

            <div className="md:col-span-5 flex flex-wrap md:justify-end gap-3">
              <div className="rounded-md border border-[#9BA8A0]/15 bg-[#070B09]/70 px-4 py-2 min-w-[88px]">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[#9BA8A0]">CRR</div>
                <div className="font-score text-xl font-bold tabular-nums text-[#B7F34A]">{score.runRate.toFixed(2)}</div>
              </div>
              {score.target !== null && (
                <>
                  <div className="rounded-md border border-[#9BA8A0]/15 bg-[#070B09]/70 px-4 py-2 min-w-[88px]">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-[#9BA8A0]">Target</div>
                    <div className="font-score text-xl font-bold tabular-nums text-[#F3F7F3]">{score.target}</div>
                  </div>
                  <div className="rounded-md border border-[#9BA8A0]/15 bg-[#070B09]/70 px-4 py-2 min-w-[88px]">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-[#9BA8A0]">Req RR</div>
                    <div className="font-score text-xl font-bold tabular-nums text-[#B7F34A]">
                      {score.requiredRunRate !== null ? score.requiredRunRate.toFixed(2) : '—'}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* Recent Overs Timeline */}
        {recentOvers.length > 0 && (
          <div className="relative z-10 pt-3 border-t border-[#9BA8A0]/15 space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Recent Overs Timeline
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {recentOvers.map(([overNum, overBalls]) => (
                <div
                  key={overNum}
                  className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-black/35 px-2.5 py-1.5"
                >
                  <span className="text-[11px] font-mono text-slate-400 mr-1">Ov {overNum}:</span>
                  {overBalls.map((b) => {
                    let label = String(b.totalRuns);
                    let cls = 'bg-white/10 text-slate-300 border-white/10';
                    if (b.isWicket) {
                      label = 'W';
                      cls = 'bg-rose-600/25 text-rose-300 border-rose-500/50 font-bold';
                    } else if (b.extraType === 'WIDE') {
                      label = 'Wd';
                      cls = 'bg-sky-600/20 text-sky-300 border-sky-500/40';
                    } else if (b.extraType === 'NO_BALL') {
                      label = b.runs > 0 ? `Nb+${b.runs}` : 'Nb';
                      cls = 'bg-sky-600/20 text-sky-300 border-sky-500/40';
                    } else if (b.isSix) {
                      label = '6';
                      cls = 'bg-amber-500/25 text-amber-300 border-amber-500/50 font-bold';
                    } else if (b.isFour) {
                      label = '4';
                      cls = 'bg-emerald-500/25 text-emerald-300 border-emerald-500/50 font-bold';
                    } else if (b.totalRuns === 0) {
                      label = '•';
                      cls = 'bg-white/5 text-slate-500 border-white/5';
                    }
                    return (
                      <span
                        key={b.id}
                        className={`inline-flex h-6 min-w-6 items-center justify-center rounded border px-1 text-[11px] font-mono ${cls}`}
                      >
                        {label}
                      </span>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Unified Crease & Bowler Strip */}
      {(activeBatters.length > 0 || currentBowler) && (
        <section className="rounded-lg stadium-surface grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#9BA8A0]/15">
          {activeBatters.slice(0, 2).map((b) => (
            <div key={b.id} className="px-4 py-3 flex items-center justify-between">
              <div>
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#F3F7F3]">
                  <span>{b.playerName}</span>
                  {b.isOnStrike && (
                    <span className="text-[#B7F34A] font-bold" title="On strike">*</span>
                  )}
                </div>
                <div className="text-[11px] text-[#9BA8A0] mt-0.5">
                  {b.fours}x4 • {b.sixes}x6 • SR {b.strikeRate.toFixed(1)}
                </div>
              </div>
              <div className="text-right font-mono">
                <span className="text-lg font-bold tabular-nums text-[#F3F7F3]">{b.runs}</span>
                <span className="text-xs text-[#9BA8A0] ml-1">({b.balls})</span>
              </div>
            </div>
          ))}
          {currentBowler && (
            <div className="px-4 py-3 flex items-center justify-between">
              <div>
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#F3F7F3]">
                  <span>{currentBowler.playerName}</span>
                  <span className="text-[10px] uppercase tracking-wider text-[#9BA8A0]">Bowling</span>
                </div>
                <div className="text-[11px] text-[#9BA8A0] mt-0.5">
                  Econ {currentBowler.economy.toFixed(2)} • Maidens {currentBowler.maidens}
                </div>
              </div>
              <div className="text-right font-mono">
                <span className="text-lg font-bold tabular-nums text-[#B7F34A]">
                  {currentBowler.wickets}-{currentBowler.runsConceded}
                </span>
                <span className="text-xs text-[#9BA8A0] ml-1">
                  ({currentBowler.overs}.{currentBowler.ballsInOver})
                </span>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Broadcast Underline Tab Navigation */}
      <div
        role="tablist"
        aria-label="Match centre sections"
        className="flex items-center gap-5 overflow-x-auto border-b border-[#9BA8A0]/15 px-1"
      >
        {TABS.map((t) => {
          const isActive = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(t.id)}
              className={`shrink-0 border-b-2 pb-2.5 pt-1 text-xs font-bold uppercase tracking-wider transition-colors ${
                isActive
                  ? 'border-[#B7F34A] text-[#F3F7F3]'
                  : 'border-transparent text-[#9BA8A0] hover:text-[#F3F7F3]'
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Main Content Area: Multi-Column on Desktop, Tabbed on Mobile */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Primary Column (8 cols on desktop) */}
        <div className="lg:col-span-8 space-y-6">
          {activeTab === 'overview' && (
            <>
              {renderScorecards()}
              <div className="rounded-lg stadium-surface p-5 space-y-3">
                <h2 className="text-sm font-bold uppercase tracking-wider text-[#F3F7F3]">
                  Runs Per Over
                </h2>
                <RunRateChart balls={balls} currentInnings={score?.inningsNumber ?? 1} />
              </div>
              {renderCommentaryCard(25)}
            </>
          )}

          {activeTab === 'commentary' && renderCommentaryCard(50)}

          {activeTab === 'scorecard' && renderScorecards()}

          {activeTab === 'statistics' && (
            <div className="space-y-6">
              <MiniCricketPitch
                striker={activeBatters.find((b) => b.isOnStrike) ?? activeBatters[0] ?? null}
                nonStriker={activeBatters.find((b) => !b.isOnStrike) ?? activeBatters[1] ?? null}
                bowler={currentBowler}
              />
              <MatchStatisticsPanel
                balls={balls}
                score={score}
                battingStats={battingStats}
                bowlingStats={bowlingStats}
              />
            </div>
          )}

          {activeTab === 'ai' && (
            <div className="space-y-6">
              <AskMatchPanel matchId={matchId} />
              {inningsSummaries.length > 0 ? (
                <div className="rounded-lg stadium-surface border-[#1D603A] p-5 space-y-4">
                  <h2 className="text-sm font-bold uppercase tracking-wider text-[#B7F34A]">
                    Innings Summary &amp; Highlights
                  </h2>
                  {inningsSummaries.map((sum) => (
                    <div key={sum.id} className="rounded-lg border border-white/10 bg-black/30 p-4 space-y-2">
                      <div className="text-xs font-bold text-white">
                        Innings {sum.inningsNumber}: {sum.battingTeam} {sum.totalRuns}/{sum.wickets} ({sum.oversDisplay} ov)
                      </div>
                      <p className="text-xs text-slate-300">{sum.summaryText}</p>
                      <ul className="space-y-1.5 pt-1">
                        {sum.highlights.map((h, i) => (
                          <li key={i} className="flex items-start gap-2 text-xs text-slate-200">
                            <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-[10px] font-bold text-emerald-300">
                              {i + 1}
                            </span>
                            <span>{h}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-xl border border-white/10 bg-[#0b121c] p-6 text-center text-xs text-slate-400">
                  AI Innings Summary with 3 highlights will be generated automatically when the current innings concludes.
                </div>
              )}
            </div>
          )}

          {activeTab === 'fanzone' && (
            <div className="space-y-6">
              <PredictionPanel
                matchId={matchId}
                score={score}
                predictions={myPredictions}
                onPredictionCreated={(p) => setMyPredictions((prev) => [p, ...prev])}
              />
              <FanChatPanel
                matchId={matchId}
                messages={chatMessages}
                wsStatus={wsStatus}
                onMessageSent={(msg) =>
                  setChatMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]))
                }
              />
              <LeaderboardPanel entries={leaderboard} />
            </div>
          )}

          {/* Completed Innings Summaries visible in Overview too when available */}
          {activeTab === 'overview' && inningsSummaries.length > 0 && (
            <div className="rounded-lg stadium-surface border-[#1D603A] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold uppercase tracking-wider text-[#B7F34A]">
                  Innings Summary &amp; Highlights
                </h2>
                <span className="text-[11px] text-[#9BA8A0] font-medium">Completed Innings</span>
              </div>
              <div className="space-y-3">
                {inningsSummaries.map((sum) => (
                  <div key={sum.id} className="rounded-lg border border-white/10 bg-black/30 p-4 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-white">
                        Innings {sum.inningsNumber}: {sum.battingTeam} {sum.totalRuns}/{sum.wickets} ({sum.oversDisplay} ov)
                      </span>
                      <span className="text-[10px] uppercase tracking-wider text-slate-400">{sum.source}</span>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">{sum.summaryText}</p>
                    <ul className="space-y-1.5 pt-1">
                      {sum.highlights.map((h, i) => (
                        <li key={i} className="flex items-start gap-2 text-xs text-slate-200">
                          <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-[10px] font-bold text-emerald-300">
                            {i + 1}
                          </span>
                          <span>{h}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Desktop Persistent Right Rail (4 cols) */}
        <aside className="hidden lg:block lg:col-span-4 space-y-6">
          <PredictionPanel
            matchId={matchId}
            score={score}
            predictions={myPredictions}
            onPredictionCreated={(p) => setMyPredictions((prev) => [p, ...prev])}
          />
          <AskMatchPanel matchId={matchId} />
          <LeaderboardPanel entries={leaderboard} />
          <FanChatPanel
            matchId={matchId}
            messages={chatMessages}
            wsStatus={wsStatus}
            onMessageSent={(msg) =>
              setChatMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]))
            }
          />
        </aside>
      </div>
      </div>
    </div>
  );
}
