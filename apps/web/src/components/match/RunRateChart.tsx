'use client';

import React, { useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import { BallDTO } from '@krikbuzz/shared';

interface RunRateChartProps {
  balls: BallDTO[];
  currentInnings: number;
}

export function RunRateChart({ balls, currentInnings }: RunRateChartProps) {
  const [mode, setMode] = useState<'manhattan' | 'worm'>('manhattan');

  const data = useMemo(() => {
    const map = new Map<number, { over: string; overNum: number; runs: number; wickets: number }>();
    for (const b of balls) {
      if (b.inningsNumber !== currentInnings) continue;
      const existing = map.get(b.overNumber) ?? {
        over: `Ov ${b.overNumber}`,
        overNum: b.overNumber,
        runs: 0,
        wickets: 0,
      };
      existing.runs += b.totalRuns;
      if (b.isWicket) existing.wickets += 1;
      map.set(b.overNumber, existing);
    }

    let cumulative = 0;
    return Array.from(map.values())
      .sort((a, b) => a.overNum - b.overNum)
      .map((item) => {
        cumulative += item.runs;
        return {
          ...item,
          cumulativeRuns: cumulative,
        };
      });
  }, [balls, currentInnings]);

  if (data.length === 0) {
    return (
      <div className="h-44 flex items-center justify-center text-xs text-slate-500">
        Manhattan &amp; Worm charts will appear once deliveries arrive.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-end gap-1.5">
        <button
          type="button"
          onClick={() => setMode('manhattan')}
          className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors ${
            mode === 'manhattan'
              ? 'bg-emerald-600 text-white'
              : 'bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800'
          }`}
        >
          Manhattan
        </button>
        <button
          type="button"
          onClick={() => setMode('worm')}
          className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors ${
            mode === 'worm'
              ? 'bg-emerald-600 text-white'
              : 'bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800'
          }`}
        >
          Run Worm
        </button>
      </div>

      <div className="h-48 w-full">
        <ResponsiveContainer width="100%" height="100%">
          {mode === 'manhattan' ? (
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
              <Bar dataKey="runs" name="Runs" fill="#22c55e" radius={[4, 4, 0, 0]} />
            </BarChart>
          ) : (
            <LineChart data={data} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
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
              <Line
                type="monotone"
                dataKey="cumulativeRuns"
                name="Total Runs"
                stroke="#22c55e"
                strokeWidth={2.5}
                dot={{ r: 3, fill: '#22c55e' }}
              />
            </LineChart>
          )}
        </ResponsiveContainer>
      </div>
    </div>
  );
}
