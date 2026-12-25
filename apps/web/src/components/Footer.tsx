import React from 'react';
import Link from 'next/link';

export function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-[#9BA8A0]/15 bg-[#070B09] py-6 mt-10">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
            <Link href="/" className="inline-flex items-center gap-2 group">
              <span className="h-3.5 w-1 rounded-full bg-[#B7F34A]" aria-hidden="true" />
              <span className="font-score text-base font-bold tracking-wider text-[#F3F7F3] group-hover:text-[#B7F34A] transition-colors">
                KRIKBUZZ <span className="text-[#B7F34A]">LIVE</span>
              </span>
            </Link>
            <span className="hidden sm:inline text-[#9BA8A0]/30">|</span>
            <p className="text-xs text-[#9BA8A0]">
              Live cricket scores, ball-by-ball commentary, predictions, and match analytics.
            </p>
          </div>

          <nav
            aria-label="Footer navigation"
            className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-[#9BA8A0]"
          >
            <Link href="/matches/demo" className="hover:text-[#F3F7F3] transition-colors">
              Live Match Centre
            </Link>
            <Link href="/matches" className="hover:text-[#F3F7F3] transition-colors">
              Matches
            </Link>
            <Link href="/leaderboard" className="hover:text-[#F3F7F3] transition-colors">
              Leaderboard
            </Link>
            <Link href="/how-it-works" className="hover:text-[#F3F7F3] transition-colors">
              How It Works
            </Link>
            <Link href="/faq" className="hover:text-[#F3F7F3] transition-colors">
              FAQ
            </Link>
            <Link href="/support" className="hover:text-[#F3F7F3] transition-colors">
              Support
            </Link>
            <Link href="/about" className="hover:text-[#F3F7F3] transition-colors">
              About
            </Link>
          </nav>
        </div>

        <div className="border-t border-[#9BA8A0]/10 pt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-[#9BA8A0]/70">
          <span>© {year} Krikbuzz Live. Built for live cricket.</span>
          <span>Matchday Broadcast &amp; Analytics</span>
        </div>
      </div>
    </footer>
  );
}
