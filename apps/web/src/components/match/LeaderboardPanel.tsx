'use client';

import React from 'react';
import { Trophy, Medal } from 'lucide-react';
import { LeaderboardEntryDTO } from '@krikbuzz/shared';
import { useAuth } from '@/context/AuthContext';

interface LeaderboardPanelProps {
  entries: LeaderboardEntryDTO[];
  loading?: boolean;
}

export function LeaderboardPanel({ entries, loading }: LeaderboardPanelProps) {
  const { user } = useAuth();
  const topThree = entries.slice(0, 3);
  const currentUserEntry = user ? entries.find((e) => e.userId === user.id) : null;

  return (
    <div className="rounded-xl border border-slate-800 bg-[#0d1523] p-5 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Trophy className="h-4 w-4 text-amber-400" />
          <h3 className="text-sm font-semibold text-white">Live Prediction Leaderboard</h3>
        </div>
        {currentUserEntry && (
          <span className="rounded bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
            Your Rank: #{currentUserEntry.rank} ({currentUserEntry.totalPoints} pts)
          </span>
        )}
      </div>

      {loading ? (
        <div className="space-y-2 animate-pulse">
          <div className="h-14 rounded bg-slate-800" />
          <div className="h-8 rounded bg-slate-800" />
          <div className="h-8 rounded bg-slate-800" />
        </div>
      ) : entries.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-800 py-8 text-center text-xs text-slate-500">
          No predictions scored yet. Submit an over prediction to claim #1!
        </div>
      ) : (
        <>
          {/* Top 3 Podium */}
          <div className="grid grid-cols-3 gap-2">
            {topThree.map((entry, idx) => (
              <div
                key={entry.userId}
                className={`rounded-lg border border-t-2 p-2.5 text-center ${
                  idx === 0
                    ? 'border-amber-500/40 border-t-amber-400 bg-amber-950/20'
                    : idx === 1
                    ? 'border-slate-600/50 border-t-slate-300 bg-slate-900/70'
                    : 'border-amber-800/40 border-t-amber-600 bg-slate-900/50'
                }`}
              >
                <div className="flex items-center justify-center gap-1 text-xs font-bold">
                  <Medal
                    className={`h-3.5 w-3.5 ${
                      idx === 0 ? 'text-amber-400' : idx === 1 ? 'text-slate-300' : 'text-amber-600'
                    }`}
                  />
                  <span>#{entry.rank}</span>
                </div>
                <div className="mt-1 truncate text-xs font-semibold text-white">{entry.userName}</div>
                <div className="text-xs font-bold text-emerald-400">{entry.totalPoints} pts</div>
                <div className="text-[10px] text-slate-400">
                  {entry.correctPredictions}/{entry.totalPredictions} exact
                </div>
              </div>
            ))}
          </div>

          {/* Full Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-[11px] uppercase text-slate-400">
                  <th className="py-2 pr-2">Rank</th>
                  <th className="py-2 px-2">Fan</th>
                  <th className="py-2 px-2 text-right">Exact</th>
                  <th className="py-2 pl-2 text-right">Pts</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {entries.slice(0, 10).map((entry) => {
                  const isMe = user?.id === entry.userId;
                  return (
                    <tr
                      key={entry.userId}
                      className={isMe ? 'bg-emerald-950/30 text-emerald-200' : 'text-slate-300'}
                    >
                      <td className="py-2 pr-2 font-mono font-semibold">#{entry.rank}</td>
                      <td className="py-2 px-2 font-medium truncate max-w-[140px]">
                        {entry.userName} {isMe && <span className="text-[10px] text-emerald-400">(You)</span>}
                      </td>
                      <td className="py-2 px-2 text-right tabular-nums text-slate-400">
                        {entry.correctPredictions}/{entry.totalPredictions}
                      </td>
                      <td className="py-2 pl-2 text-right font-bold tabular-nums text-white">
                        {entry.totalPoints}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
