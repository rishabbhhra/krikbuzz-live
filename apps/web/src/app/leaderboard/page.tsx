'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { LeaderboardEntryDTO } from '@krikbuzz/shared';
import { apiFetch } from '@/lib/api';
import { LeaderboardPanel } from '@/components/match/LeaderboardPanel';

export default function LeaderboardPage() {
  const [entries, setEntries] = useState<LeaderboardEntryDTO[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ leaderboard: LeaderboardEntryDTO[] }>('/api/matches/demo/leaderboard')
      .then((res) => setEntries(res.leaderboard))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6 py-10 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-score text-3xl font-bold uppercase tracking-wide text-[#F3F7F3]">
            Match Prediction Leaderboard
          </h1>
          <p className="text-sm text-[#9BA8A0]">
            10 points for exact over bucket, 3 points for adjacent bucket.
          </p>
        </div>
        <Link
          href="/matches/demo"
          className="rounded-lg bg-[#B7F34A] px-4 py-2 text-xs font-extrabold uppercase tracking-wider text-[#070B09] hover:bg-[#c8f76e]"
        >
          Go to Match Centre
        </Link>
      </div>

      <LeaderboardPanel entries={entries} loading={loading} />
    </div>
  );
}
