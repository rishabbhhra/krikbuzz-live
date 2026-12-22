'use client';

import React, { useMemo } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { BallDTO } from '@krikbuzz/shared';

interface RunRateChartProps {
  balls: BallDTO[];
  currentInnings: number;
}

export function RunRateChart({ balls, currentInnings }: RunRateChartProps) {
  const data = useMemo(() => {
    const map = new Map<number, { over: string; runs: number; wickets: number }>();
    for (const b of balls) {
      if (b.inningsNumber !== currentInnings) continue;
      const existing = map.get(b.overNumber) ?? {
        over: `Ov ${b.overNumber}`,
        runs: 0,
        wickets: 0,
      };
      existing.runs += b.totalRuns;
      if (b.isWicket) existing.wickets += 1;
      map.set(b.overNumber, existing);
    }
    return Array.from(map.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([, v]) => v);
  }, [balls, currentInnings]);

  if (data.length === 0) {
    return (
      <div className="h-44 flex items-center justify-center text-xs text-slate-500">
        Over-by-over run chart will appear once deliveries arrive.
      </div>
    );
  }

  return (
    <div className="h-48 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
          <XAxis dataKey="over" stroke="#64748b" fontSize={11} tickLine={false} />
          <YAxis stroke="#64748b" fontSize={11} tickLine={false} allowDecimals={false} />
          <Tooltip
            contentStyle={{
              backgroundColor: '#0f172a',
              borderColor: '#334155',
              borderRadius: '0.5rem',
              fontSize: '12px',
              color: '#f8fafc',
            }}
          />
          <Bar dataKey="runs" fill="#22c55e" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
