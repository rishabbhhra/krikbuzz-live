'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Radio, MapPin, ArrowRight } from 'lucide-react';
import { MatchSummaryDTO } from '@krikbuzz/shared';
import { apiFetch } from '@/lib/api';
import { getCountryFlag } from '@/lib/flags';

type FilterTab = 'ALL' | 'LIVE' | 'UPCOMING' | 'COMPLETED';

export default function MatchesPage() {
  const [matches, setMatches] = useState<MatchSummaryDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<FilterTab>('ALL');

  useEffect(() => {
    apiFetch<{ matches: MatchSummaryDTO[] }>('/api/matches')
      .then((res) => setMatches(res.matches))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const filtered = matches.filter((m) => (filter === 'ALL' ? true : m.status === filter));

  return (
    <div className="relative min-h-[calc(100vh-4rem)] overflow-hidden bg-[#070B09]">
      {/* Stadium Night Background */}
      <div className="pointer-events-none absolute inset-0 z-0">
        <Image
          src="/images/stadium-night.jpg"
          alt="Cricket stadium at night under floodlights"
          fill
          priority
          sizes="100vw"
          className="object-cover object-center opacity-40"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#070B09]/75 via-[#0B1711]/75 to-[#070B09]" />
      </div>

      <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 py-10 space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <h1 className="font-score text-3xl sm:text-4xl font-bold uppercase tracking-wide text-[#F3F7F3]">
              Matchday Fixtures
            </h1>
            <p className="text-sm text-[#9BA8A0]">
              Select a match to enter the live stadium broadcast, predictions, and AI insights.
            </p>
          </div>

          <div className="flex items-center gap-1.5 rounded-lg stadium-card p-1">
            {(['ALL', 'LIVE', 'UPCOMING', 'COMPLETED'] as FilterTab[]).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`rounded-md px-3 py-1.5 text-xs font-bold uppercase tracking-wider transition-colors ${
                  filter === tab
                    ? 'bg-[#B7F34A] text-[#070B09]'
                    : 'text-[#9BA8A0] hover:text-[#F3F7F3]'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="h-44 rounded-lg stadium-card animate-pulse" />
        ) : filtered.length === 0 ? (
          <div className="rounded-lg border border-dashed border-[#9BA8A0]/25 bg-[#0B1711]/85 p-10 text-center space-y-2">
            <p className="text-sm font-semibold text-[#F3F7F3]">
              No {filter === 'ALL' ? '' : filter.toLowerCase()} matches found.
            </p>
            <p className="text-xs text-[#9BA8A0]">
              Switch to Live or All to open the always-live demo match.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {filtered.map((m) => {
              const isLive = m.status === 'LIVE';
              return (
                <Link
                  key={m.id}
                  href={`/matches/${m.id}`}
                  className={`group rounded-lg stadium-card border p-5 space-y-4 transition-colors ${
                    isLive
                      ? 'border-[#1D603A] hover:border-[#B7F34A]/60'
                      : 'border-[#9BA8A0]/15 hover:border-[#9BA8A0]/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#B7F34A]">
                      {m.tournament}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {m.id === 'demo' && (
                        <span className="rounded bg-[#102D20] border border-[#1D603A] px-2 py-0.5 text-[10px] font-semibold uppercase text-[#F3F7F3]">
                          Simulated
                        </span>
                      )}
                      <span
                        className={`inline-flex items-center gap-1.5 rounded px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                          isLive
                            ? 'bg-[#FF4545]/15 border border-[#FF4545]/50 text-[#FF4545]'
                            : 'bg-[#102D20] border border-[#9BA8A0]/20 text-[#9BA8A0]'
                        }`}
                      >
                        {isLive && <Radio className="h-3 w-3 animate-pulse" />}
                        {m.status}
                      </span>
                    </div>
                  </div>

                  <div>
                    <h2 className="font-score text-2xl font-bold text-[#F3F7F3] group-hover:text-[#B7F34A] transition-colors flex items-center gap-2 flex-wrap">
                      <span>{getCountryFlag(m.teamA)}</span>
                      <span>{m.teamA}</span>
                      <span className="text-[#9BA8A0] font-normal">vs</span>
                      <span>{getCountryFlag(m.teamB)}</span>
                      <span>{m.teamB}</span>
                    </h2>
                    <div className="flex items-center gap-1.5 text-xs text-[#9BA8A0] mt-1">
                      <MapPin className="h-3.5 w-3.5" />
                      {m.venue}
                    </div>
                  </div>

                  {m.score && (
                    <div className="flex items-baseline justify-between border-t border-[#9BA8A0]/15 pt-4">
                      <div>
                        <span className="text-xs text-[#9BA8A0]">{m.score.battingTeam}: </span>
                        <span className="font-score text-2xl font-bold tabular-nums text-[#F3F7F3]">
                          {m.score.totalRuns}/{m.score.wickets}
                        </span>
                        <span className="font-mono text-xs text-[#9BA8A0] ml-1.5">
                          ({m.score.oversDisplay} ov)
                        </span>
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-[#B7F34A]">
                        View Match <ArrowRight className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  )}
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
