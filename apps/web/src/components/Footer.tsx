import React from 'react';
import Link from 'next/link';

export function Footer() {
  return (
    <footer className="border-t border-slate-800/80 bg-[#060911] py-8 mt-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-slate-300">Krikbuzz Live</span>
          <span>•</span>
          <span>Real-Time Cricket Match Centre &amp; AI Analytics</span>
        </div>
        <div className="flex items-center gap-5">
          <Link href="/matches/demo" className="hover:text-slate-300 transition-colors">
            Live Match
          </Link>
          <Link href="/leaderboard" className="hover:text-slate-300 transition-colors">
            Leaderboard
          </Link>
          <Link href="/about" className="hover:text-slate-300 transition-colors">
            Architecture
          </Link>
        </div>
      </div>
    </footer>
  );
}
