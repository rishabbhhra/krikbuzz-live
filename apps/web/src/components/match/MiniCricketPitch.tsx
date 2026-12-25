'use client';

import React from 'react';
import { BattingStatDTO, BowlingStatDTO } from '@krikbuzz/shared';

interface MiniCricketPitchProps {
  striker: BattingStatDTO | null;
  nonStriker: BattingStatDTO | null;
  bowler: BowlingStatDTO | null;
}

export function MiniCricketPitch({ striker, nonStriker, bowler }: MiniCricketPitchProps) {
  return (
    <div className="rounded-xl stadium-surface p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-bold uppercase tracking-wider text-[#F3F7F3]">
          Live Pitch Positions
        </h3>
        <span className="text-[11px] text-[#9BA8A0]">22-Yard Crease View</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
        <div className="sm:col-span-5 flex justify-center">
          <svg
            viewBox="0 0 220 92"
            className="w-full max-w-[240px] h-auto"
            aria-label="Live cricket pitch positions"
          >
            {/* Outfield & Pitch */}
            <rect x="2" y="2" width="216" height="88" rx="10" fill="#0D2418" stroke="#1D603A" strokeWidth="1.5" />
            <rect x="34" y="22" width="152" height="48" rx="4" fill="#2A261C" stroke="#574D3A" strokeWidth="1" />
            {/* Crease Lines */}
            <line x1="54" y1="22" x2="54" y2="70" stroke="#F3F7F3" strokeWidth="1.2" opacity="0.65" />
            <line x1="166" y1="22" x2="166" y2="70" stroke="#F3F7F3" strokeWidth="1.2" opacity="0.65" />
            {/* Stumps */}
            <rect x="46" y="42" width="3" height="8" fill="#F3F7F3" />
            <rect x="171" y="42" width="3" height="8" fill="#F3F7F3" />

            {/* Striker Marker (left crease) */}
            <circle cx="62" cy="46" r="6" fill="#B7F34A" />
            <text x="62" y="49" textAnchor="middle" fontSize="7" fontWeight="bold" fill="#070B09">
              S
            </text>

            {/* Non-Striker Marker (right crease, off-center) */}
            <circle cx="156" cy="31" r="5.5" fill="#F3F7F3" opacity="0.9" />
            <text x="156" y="34" textAnchor="middle" fontSize="6.5" fontWeight="bold" fill="#070B09">
              NS
            </text>

            {/* Bowler Marker (run-up right) */}
            <circle cx="192" cy="46" r="6" fill="#FF4545" />
            <text x="192" y="49" textAnchor="middle" fontSize="7" fontWeight="bold" fill="#F3F7F3">
              B
            </text>
          </svg>
        </div>

        <div className="sm:col-span-7 space-y-2 text-xs">
          <div className="flex items-center justify-between rounded-lg bg-[#102D20]/60 px-3 py-2 border border-[#1D603A]/40">
            <span className="flex items-center gap-2 text-[#9BA8A0]">
              <span className="h-2.5 w-2.5 rounded-full bg-[#B7F34A]" />
              Striker
            </span>
            <span className="font-semibold text-[#F3F7F3]">
              {striker ? `${striker.playerName} (${striker.runs} off ${striker.balls})` : '—'}
            </span>
          </div>

          <div className="flex items-center justify-between rounded-lg bg-[#070B09]/60 px-3 py-2 border border-white/10">
            <span className="flex items-center gap-2 text-[#9BA8A0]">
              <span className="h-2.5 w-2.5 rounded-full bg-[#F3F7F3]" />
              Non-Striker
            </span>
            <span className="font-semibold text-[#F3F7F3]">
              {nonStriker ? `${nonStriker.playerName} (${nonStriker.runs} off ${nonStriker.balls})` : '—'}
            </span>
          </div>

          <div className="flex items-center justify-between rounded-lg bg-[#070B09]/60 px-3 py-2 border border-white/10">
            <span className="flex items-center gap-2 text-[#9BA8A0]">
              <span className="h-2.5 w-2.5 rounded-full bg-[#FF4545]" />
              Bowler
            </span>
            <span className="font-semibold text-[#F3F7F3]">
              {bowler
                ? `${bowler.playerName} (${bowler.wickets}-${bowler.runsConceded}, ${bowler.overs}.${bowler.ballsInOver})`
                : '—'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
