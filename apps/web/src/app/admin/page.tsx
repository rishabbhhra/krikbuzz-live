'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Play, Square, SkipForward, Shield, Users, Activity, Database, RefreshCw } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { ApiError, apiFetch } from '@/lib/api';

interface AdminStats {
  matchId: string;
  connectedClients: number;
  totalConnectedClients: number;
  redisConnected: boolean;
  simulator: {
    running: boolean;
    intervalMs: number;
    lastTickAt: string | null;
    totalSimulatedBalls: number;
  };
  counts: {
    balls: number;
    predictions: number;
    chatMessages: number;
    registeredUsers: number;
  };
}

export default function AdminPage() {
  const { user, loading: authLoading } = useAuth();
  const { showToast } = useToast();
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState(false);

  const fetchStats = useCallback(async () => {
    try {
      const res = await apiFetch<AdminStats>('/api/matches/demo/admin/stats');
      setStats(res);
    } catch {
      // handled below
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authLoading && user?.role === 'ADMIN') {
      void fetchStats();
      const id = setInterval(() => void fetchStats(), 4000);
      return () => clearInterval(id);
    } else if (!authLoading) {
      setLoading(false);
    }
  }, [authLoading, user, fetchStats]);

  const sendSimAction = async (action: 'start' | 'stop' | 'tick') => {
    setActing(true);
    try {
      await apiFetch('/api/matches/demo/simulate', {
        method: 'POST',
        body: JSON.stringify({ action }),
      });
      showToast(`Simulator action "${action}" executed.`, 'success');
      await fetchStats();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Admin action failed', 'error');
    } finally {
      setActing(false);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12 animate-pulse">
        <div className="h-48 rounded-xl bg-slate-900 border border-slate-800" />
      </div>
    );
  }

  if (!user || user.role !== 'ADMIN') {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center space-y-4">
        <Shield className="h-10 w-10 text-rose-400 mx-auto" />
        <h1 className="text-xl font-bold text-white">Admin Access Required</h1>
        <p className="text-sm text-slate-400">
          This area is restricted to authorized administrators.
        </p>
        <Link
          href="/login"
          className="inline-block rounded-md bg-emerald-600 px-4 py-2 text-sm font-semibold text-white"
        >
          Sign in as Admin
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 py-10 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <Shield className="h-5 w-5 text-emerald-400" />
            Admin Operations Console
          </h1>
          <p className="text-sm text-slate-400">Manage the live ball simulator and monitor match telemetry.</p>
        </div>

        <button
          type="button"
          onClick={() => void fetchStats()}
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </button>
      </div>

      {stats && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="rounded-xl border border-slate-800 bg-[#0d1523] p-4 space-y-1">
              <div className="flex items-center gap-1.5 text-xs text-slate-400">
                <Users className="h-3.5 w-3.5 text-emerald-400" />
                Connected Clients
              </div>
              <div className="text-2xl font-bold tabular-nums text-white">{stats.totalConnectedClients}</div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#0d1523] p-4 space-y-1">
              <div className="flex items-center gap-1.5 text-xs text-slate-400">
                <Activity className="h-3.5 w-3.5 text-emerald-400" />
                Persisted Balls
              </div>
              <div className="text-2xl font-bold tabular-nums text-white">{stats.counts.balls}</div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#0d1523] p-4 space-y-1">
              <div className="flex items-center gap-1.5 text-xs text-slate-400">
                <Database className="h-3.5 w-3.5 text-emerald-400" />
                Predictions
              </div>
              <div className="text-2xl font-bold tabular-nums text-white">{stats.counts.predictions}</div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#0d1523] p-4 space-y-1">
              <div className="text-xs text-slate-400">Redis Pub/Sub</div>
              <div className={`text-lg font-bold ${stats.redisConnected ? 'text-emerald-400' : 'text-amber-400'}`}>
                {stats.redisConnected ? 'Connected' : 'In-Memory Fallback'}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#0d1523] p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-white">Ball Simulator (Match: demo)</h2>
                <p className="text-xs text-slate-400">
                  Interval: {stats.simulator.intervalMs}ms • Simulated this session: {stats.simulator.totalSimulatedBalls}
                </p>
              </div>
              <span
                className={`rounded px-2.5 py-1 text-xs font-bold uppercase ${
                  stats.simulator.running
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : 'bg-slate-800 text-slate-400 border border-slate-700'
                }`}
              >
                {stats.simulator.running ? 'RUNNING' : 'STOPPED'}
              </span>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                disabled={acting || stats.simulator.running}
                onClick={() => void sendSimAction('start')}
                className="inline-flex items-center gap-2 rounded-md bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
              >
                <Play className="h-3.5 w-3.5" />
                Start Simulator
              </button>
              <button
                type="button"
                disabled={acting || !stats.simulator.running}
                onClick={() => void sendSimAction('stop')}
                className="inline-flex items-center gap-2 rounded-md border border-rose-500/50 bg-rose-950/50 px-4 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-900/50 disabled:opacity-50"
              >
                <Square className="h-3.5 w-3.5" />
                Stop Simulator
              </button>
              <button
                type="button"
                disabled={acting}
                onClick={() => void sendSimAction('tick')}
                className="inline-flex items-center gap-2 rounded-md border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 disabled:opacity-50"
              >
                <SkipForward className="h-3.5 w-3.5" />
                Simulate Next Ball Now
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
