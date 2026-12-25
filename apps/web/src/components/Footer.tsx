import React from 'react';
import Link from 'next/link';
import { Radio } from 'lucide-react';

export function Footer() {
  return (
    <footer className="border-t border-white/10 bg-[#05080d] py-10 mt-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 grid grid-cols-1 md:grid-cols-3 gap-8 items-center text-xs text-slate-400">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <Radio className="h-4 w-4 text-emerald-400" />
            <span>Krikbuzz <span className="text-lime-400">Live</span></span>
          </div>
          <p className="text-slate-500">
            Real-time cricket broadcast engine, over predictions, and database-grounded AI insights.
          </p>
        </div>

        <div className="flex flex-wrap md:justify-center gap-5 font-medium">
          <Link href="/matches/demo" className="hover:text-white transition-colors">
            Live Match Centre
          </Link>
          <Link href="/matches" className="hover:text-white transition-colors">
            Matches
          </Link>
          <Link href="/leaderboard" className="hover:text-white transition-colors">
            Leaderboard
          </Link>
          <Link href="/about" className="hover:text-white transition-colors">
            Architecture
          </Link>
        </div>

        <div className="md:text-right text-slate-500">
          PostgreSQL • Redis Pub/Sub • WebSocket Replay • Gemini AI
        </div>
      </div>
    </footer>
  );
}
