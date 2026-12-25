import React from 'react';
import Link from 'next/link';
import { Radio } from 'lucide-react';

export function Footer() {
  return (
    <footer className="border-t border-[#9BA8A0]/15 bg-[#070B09] py-10 mt-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 grid grid-cols-1 md:grid-cols-3 gap-8 items-center text-xs text-[#9BA8A0]">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 font-score text-lg font-bold tracking-wide text-[#F3F7F3]">
            <Radio className="h-4 w-4 text-[#B7F34A]" />
            <span>KRIKBUZZ <span className="text-[#B7F34A]">LIVE</span></span>
          </div>
          <p className="text-[#9BA8A0]/80">
            Live cricket scores, ball-by-ball commentary, over predictions, and match analytics.
          </p>
        </div>

        <div className="flex flex-wrap md:justify-center gap-5 font-medium">
          <Link href="/matches/demo" className="hover:text-[#B7F34A] transition-colors">
            Live Match Centre
          </Link>
          <Link href="/matches" className="hover:text-[#B7F34A] transition-colors">
            Matches
          </Link>
          <Link href="/leaderboard" className="hover:text-[#B7F34A] transition-colors">
            Leaderboard
          </Link>
          <Link href="/about" className="hover:text-[#B7F34A] transition-colors">
            About
          </Link>
        </div>

        <div className="md:text-right text-[#9BA8A0]/70">
          Krikbuzz Live • Matchday Platform
        </div>
      </div>
    </footer>
  );
}
