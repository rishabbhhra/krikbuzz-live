'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Award,
  Bell,
  CheckCircle2,
  Eye,
  EyeOff,
  History,
  Lock,
  LogOut,
  RefreshCw,
  Settings,
  Shield,
  Target,
  Trophy,
  User as UserIcon,
} from 'lucide-react';
import { AccountSummaryDTO } from '@krikbuzz/shared';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { apiFetch } from '@/lib/api';

type AccountTab = 'overview' | 'predictions' | 'achievements' | 'settings';

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

function formatDate(iso?: string): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function AccountContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, token, loading: authLoading, logout, updateUser } = useAuth();
  const { showToast: addToast } = useToast();

  const tabParam = searchParams.get('tab');
  const initialTab: AccountTab =
    tabParam === 'predictions' || tabParam === 'achievements' || tabParam === 'settings'
      ? tabParam
      : 'overview';

  const [activeTab, setActiveTab] = useState<AccountTab>(initialTab);
  const [summary, setSummary] = useState<AccountSummaryDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Profile form state
  const [nameInput, setNameInput] = useState('');
  const [usernameInput, setUsernameInput] = useState('');
  const [avatarUrlInput, setAvatarUrlInput] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  // Notification preferences state
  const [notifyOverLocks, setNotifyOverLocks] = useState(true);
  const [notifyInningsSummary, setNotifyInningsSummary] = useState(true);
  const [notifyRankChanges, setNotifyRankChanges] = useState(false);
  const [savingPrefs, setSavingPrefs] = useState(false);

  // Password form state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    if (
      tabParam === 'overview' ||
      tabParam === 'predictions' ||
      tabParam === 'achievements' ||
      tabParam === 'settings'
    ) {
      setActiveTab(tabParam);
    }
  }, [tabParam]);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace('/login');
    }
  }, [authLoading, user, router]);

  const loadSummary = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<AccountSummaryDTO>('/api/account/summary', { token });
      setSummary(data);
      setNameInput(data.user.name);
      setUsernameInput(data.user.username ?? '');
      setAvatarUrlInput(data.user.avatarUrl ?? '');
      setNotifyOverLocks(data.user.notifyOverLocks ?? true);
      setNotifyInningsSummary(data.user.notifyInningsSummary ?? true);
      setNotifyRankChanges(data.user.notifyRankChanges ?? false);
      updateUser(data.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load account details.');
    } finally {
      setLoading(false);
    }
  }, [token, updateUser]);

  useEffect(() => {
    if (user && token) {
      void loadSummary();
    }
  }, [user?.id, token, loadSummary]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSavingProfile(true);
    try {
      const res = await apiFetch<{ user: AccountSummaryDTO['user'] }>('/api/account/profile', {
        method: 'PATCH',
        token,
        body: JSON.stringify({
          name: nameInput,
          username: usernameInput.trim() || null,
          avatarUrl: avatarUrlInput.trim() || null,
        }),
      });
      updateUser(res.user);
      setSummary((prev) => (prev ? { ...prev, user: res.user } : prev));
      addToast('Profile updated', 'success');
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Failed to update profile', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSavePreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSavingPrefs(true);
    try {
      const res = await apiFetch<{ user: AccountSummaryDTO['user'] }>('/api/account/preferences', {
        method: 'PATCH',
        token,
        body: JSON.stringify({
          notifyOverLocks,
          notifyInningsSummary,
          notifyRankChanges,
        }),
      });
      updateUser(res.user);
      setSummary((prev) => (prev ? { ...prev, user: res.user } : prev));
      addToast('Notification preferences saved', 'success');
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Failed to save preferences', 'error');
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    if (newPassword !== confirmPassword) {
      addToast('New passwords do not match', 'error');
      return;
    }
    setSavingPassword(true);
    try {
      await apiFetch<{ message: string }>('/api/account/password', {
        method: 'POST',
        token,
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      addToast('Password updated successfully', 'success');
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Failed to update password', 'error');
    } finally {
      setSavingPassword(false);
    }
  };

  const handleLogout = () => {
    logout();
    router.push('/');
  };

  if (authLoading || (!user && loading)) {
    return (
      <div className="min-h-[calc(100vh-4rem)] broadcast-pitch-bg">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 py-8 space-y-6 animate-pulse">
          <div className="h-32 rounded-lg stadium-surface" />
          <div className="h-12 rounded-lg stadium-surface" />
          <div className="h-64 rounded-lg stadium-surface" />
        </div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  const profileUser = summary?.user ?? user;
  const stats = summary?.stats;
  const predictions = summary?.predictions ?? [];
  const achievements = summary?.achievements ?? [];

  const tabs: { id: AccountTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'overview', label: 'Overview', icon: UserIcon },
    { id: 'predictions', label: 'Predictions', icon: History },
    { id: 'achievements', label: 'Achievements', icon: Award },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <div className="min-h-[calc(100vh-4rem)] broadcast-pitch-bg">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 py-8 space-y-6">
        {/* Account Header */}
        <header className="rounded-lg stadium-surface p-5 sm:p-6 border-t-2 border-t-[#B7F34A]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div className="flex items-center gap-4 min-w-0">
              {profileUser.avatarUrl ? (
                <img
                  src={profileUser.avatarUrl}
                  alt={profileUser.name}
                  className="h-14 w-14 rounded-lg object-cover border border-[#1D603A] shrink-0"
                />
              ) : (
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg border border-[#1D603A] bg-[#102D20] font-heading text-lg font-semibold text-[#B7F34A]">
                  {getInitials(profileUser.name)}
                </div>
              )}

              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-heading text-xl sm:text-2xl font-semibold text-[#F3F7F3] truncate">
                    {profileUser.name}
                  </h1>
                  <span className="rounded bg-[#102D20] border border-[#1D603A] px-2 py-0.5 text-[10px] font-semibold uppercase text-[#B7F34A]">
                    {profileUser.role}
                  </span>
                </div>
                <p className="text-xs text-[#9BA8A0] truncate">
                  {profileUser.username ? `@${profileUser.username} · ` : ''}
                  {profileUser.email} · Joined {formatDate(profileUser.createdAt)}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <Link
                href="/matches/demo"
                className="rounded-md bg-[#B7F34A] px-3.5 py-2 text-xs font-semibold text-[#070B09] hover:bg-[#c8f76e] transition-colors"
              >
                Live Match Centre
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#9BA8A0]/20 px-3 py-2 text-xs font-medium text-[#9BA8A0] hover:border-[#FF4545]/50 hover:text-[#FF4545] transition-colors"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </div>
          </div>

          {/* Real Performance Strip */}
          {stats && (
            <div className="mt-5 pt-4 border-t border-[#9BA8A0]/15 grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div>
                <div className="text-[11px] text-[#9BA8A0]">Total Points</div>
                <div className="font-heading text-xl font-semibold tabular-nums text-[#B7F34A]">
                  {stats.totalPoints}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#9BA8A0]">Demo Match Rank</div>
                <div className="font-heading text-xl font-semibold tabular-nums text-[#F3F7F3]">
                  {stats.currentRank ? `#${stats.currentRank}` : 'Unranked'}
                  {stats.totalRankedUsers > 0 && stats.currentRank && (
                    <span className="text-xs font-normal text-[#9BA8A0] ml-1">
                      / {stats.totalRankedUsers}
                    </span>
                  )}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#9BA8A0]">Exact Accuracy</div>
                <div className="font-heading text-xl font-semibold tabular-nums text-[#F3F7F3]">
                  {stats.accuracy}%
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#9BA8A0]">Exact / Scored</div>
                <div className="font-heading text-xl font-semibold tabular-nums text-[#F3F7F3]">
                  {stats.exactPredictions} / {stats.scoredPredictions}
                </div>
              </div>
            </div>
          )}
        </header>

        {/* Tab Bar */}
        <nav aria-label="Account sections" className="flex flex-wrap gap-2 border-b border-[#9BA8A0]/15 pb-3">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-[#102D20] text-[#F3F7F3] border border-[#1D603A]'
                    : 'text-[#9BA8A0] hover:bg-[#0B1711] hover:text-[#F3F7F3]'
                }`}
              >
                <Icon className={`h-3.5 w-3.5 ${active ? 'text-[#B7F34A]' : ''}`} />
                {tab.label}
              </button>
            );
          })}
        </nav>

        {/* Content States */}
        {loading ? (
          <div className="space-y-4 animate-pulse">
            <div className="h-44 rounded-lg stadium-surface" />
            <div className="h-44 rounded-lg stadium-surface" />
          </div>
        ) : error ? (
          <div className="rounded-lg stadium-surface p-8 text-center space-y-3">
            <p className="text-sm font-semibold text-[#F3F7F3]">Unable to load account summary</p>
            <p className="text-xs text-[#9BA8A0]">{error}</p>
            <button
              type="button"
              onClick={() => void loadSummary()}
              className="inline-flex items-center gap-2 rounded-md bg-[#B7F34A] px-4 py-2 text-xs font-semibold text-[#070B09]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry
            </button>
          </div>
        ) : (
          <>
            {activeTab === 'overview' && stats && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 space-y-4">
                  <section className="rounded-lg stadium-surface overflow-hidden">
                    <div className="flex items-center justify-between border-b border-[#9BA8A0]/15 px-4 py-3">
                      <h2 className="font-heading text-sm font-semibold text-[#F3F7F3]">
                        Recent Predictions
                      </h2>
                      <button
                        type="button"
                        onClick={() => setActiveTab('predictions')}
                        className="text-xs text-[#B7F34A] hover:underline"
                      >
                        View all ({predictions.length})
                      </button>
                    </div>

                    {predictions.length === 0 ? (
                      <div className="p-6 text-center space-y-2.5">
                        <p className="text-xs text-[#9BA8A0]">
                          You haven&apos;t submitted any over predictions yet.
                        </p>
                        <Link
                          href="/matches/demo"
                          className="inline-block rounded-md bg-[#B7F34A] px-3.5 py-2 text-xs font-semibold text-[#070B09]"
                        >
                          Predict Next Over
                        </Link>
                      </div>
                    ) : (
                      <div className="divide-y divide-[#9BA8A0]/10">
                        {predictions.slice(0, 5).map((p) => (
                          <div
                            key={p.id}
                            className="flex items-center justify-between gap-3 px-4 py-3 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="font-medium text-[#F3F7F3]">
                                {p.teamAShort} vs {p.teamBShort} · Inn {p.innings}, Over {p.over}
                              </div>
                              <div className="text-[11px] text-[#9BA8A0]">
                                Pick: <span className="text-[#F3F7F3]">{p.bucket}</span>
                                {p.actualRuns !== null && p.actualBucket && (
                                  <span>
                                    {' '}
                                    · Actual: {p.actualRuns} runs ({p.actualBucket})
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className="shrink-0 text-right tabular-nums">
                              {p.status === 'SCORED' ? (
                                <span
                                  className={`font-semibold ${
                                    p.pointsAwarded === 10
                                      ? 'text-[#B7F34A]'
                                      : p.pointsAwarded === 3
                                      ? 'text-[#F3F7F3]'
                                      : 'text-[#9BA8A0]'
                                  }`}
                                >
                                  +{p.pointsAwarded} pts
                                </span>
                              ) : (
                                <span className="text-[11px] text-[#9BA8A0]">{p.status}</span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                </div>

                <aside className="space-y-4">
                  <section className="rounded-lg stadium-surface p-4 space-y-3">
                    <h2 className="font-heading text-sm font-semibold text-[#F3F7F3]">
                      Matchday Activity
                    </h2>
                    <dl className="space-y-2 text-xs">
                      <div className="flex justify-between">
                        <dt className="text-[#9BA8A0]">Predictions Submitted</dt>
                        <dd className="font-medium tabular-nums text-[#F3F7F3]">
                          {stats.totalPredictions}
                        </dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="text-[#9BA8A0]">Exact Calls (10 pts)</dt>
                        <dd className="font-medium tabular-nums text-[#B7F34A]">
                          {stats.exactPredictions}
                        </dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="text-[#9BA8A0]">Close Calls (3 pts)</dt>
                        <dd className="font-medium tabular-nums text-[#F3F7F3]">
                          {stats.closePredictions}
                        </dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="text-[#9BA8A0]">Fan Chat Messages</dt>
                        <dd className="font-medium tabular-nums text-[#F3F7F3]">
                          {stats.chatMessagesCount}
                        </dd>
                      </div>
                    </dl>
                  </section>

                  <section className="rounded-lg stadium-surface p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <h2 className="font-heading text-sm font-semibold text-[#F3F7F3]">
                        Achievements
                      </h2>
                      <button
                        type="button"
                        onClick={() => setActiveTab('achievements')}
                        className="text-xs text-[#B7F34A] hover:underline"
                      >
                        All ({achievements.filter((a) => a.unlocked).length}/{achievements.length})
                      </button>
                    </div>
                    <div className="space-y-2">
                      {achievements.slice(0, 3).map((ach) => (
                        <div
                          key={ach.id}
                          className="flex items-center justify-between gap-2 text-xs"
                        >
                          <span className={ach.unlocked ? 'text-[#F3F7F3]' : 'text-[#9BA8A0]'}>
                            {ach.title}
                          </span>
                          <span
                            className={`text-[11px] tabular-nums ${
                              ach.unlocked ? 'text-[#B7F34A]' : 'text-[#9BA8A0]/70'
                            }`}
                          >
                            {ach.unlocked ? 'Unlocked' : ach.progressLabel}
                          </span>
                        </div>
                      ))}
                    </div>
                  </section>
                </aside>
              </div>
            )}

            {activeTab === 'predictions' && (
              <section className="rounded-lg stadium-surface overflow-hidden">
                <div className="flex items-center justify-between border-b border-[#9BA8A0]/15 px-4 py-3">
                  <h2 className="font-heading text-sm font-semibold text-[#F3F7F3]">
                    Prediction History
                  </h2>
                  <span className="text-xs tabular-nums text-[#9BA8A0]">
                    {predictions.length} record{predictions.length === 1 ? '' : 's'}
                  </span>
                </div>

                {predictions.length === 0 ? (
                  <div className="p-10 text-center space-y-3">
                    <Target className="h-6 w-6 text-[#9BA8A0] mx-auto" />
                    <p className="text-sm font-medium text-[#F3F7F3]">No predictions yet</p>
                    <p className="text-xs text-[#9BA8A0] max-w-md mx-auto">
                      Head to the live match centre to predict the runs scored in the upcoming over.
                    </p>
                    <Link
                      href="/matches/demo"
                      className="inline-block rounded-md bg-[#B7F34A] px-4 py-2 text-xs font-semibold text-[#070B09]"
                    >
                      Predict Next Over
                    </Link>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#9BA8A0]/15 bg-[#070B09]/50 text-[11px] font-medium text-[#9BA8A0]">
                          <th className="py-2.5 pl-4 pr-3">Match</th>
                          <th className="py-2.5 px-3">Innings / Over</th>
                          <th className="py-2.5 px-3">Your Pick</th>
                          <th className="py-2.5 px-3">Actual</th>
                          <th className="py-2.5 px-3">Status</th>
                          <th className="py-2.5 pl-3 pr-4 text-right">Points</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#9BA8A0]/10">
                        {predictions.map((p) => (
                          <tr key={p.id} className="hover:bg-[#102D20]/30 transition-colors">
                            <td className="py-3 pl-4 pr-3 font-medium text-[#F3F7F3]">
                              <Link href={`/matches/${p.matchId}`} className="hover:text-[#B7F34A]">
                                {p.teamAShort} vs {p.teamBShort}
                              </Link>
                            </td>
                            <td className="py-3 px-3 tabular-nums text-[#9BA8A0]">
                              Inn {p.innings} · Ov {p.over}
                            </td>
                            <td className="py-3 px-3 font-medium text-[#F3F7F3]">{p.bucket}</td>
                            <td className="py-3 px-3 tabular-nums text-[#9BA8A0]">
                              {p.actualRuns !== null && p.actualBucket
                                ? `${p.actualRuns} runs (${p.actualBucket})`
                                : '—'}
                            </td>
                            <td className="py-3 px-3 text-[11px] text-[#9BA8A0]">{p.status}</td>
                            <td
                              className={`py-3 pl-3 pr-4 text-right font-semibold tabular-nums ${
                                p.pointsAwarded === 10
                                  ? 'text-[#B7F34A]'
                                  : p.pointsAwarded === 3
                                  ? 'text-[#F3F7F3]'
                                  : 'text-[#9BA8A0]'
                              }`}
                            >
                              {p.status === 'SCORED' ? `+${p.pointsAwarded}` : '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            )}

            {activeTab === 'achievements' && stats && (
              <div className="space-y-4">
                <div className="rounded-lg stadium-surface p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t-2 border-t-[#1D603A]">
                  <div className="flex items-center gap-3">
                    <Trophy className="h-5 w-5 text-[#B7F34A] shrink-0" />
                    <div>
                      <h2 className="font-heading text-sm font-semibold text-[#F3F7F3]">
                        Current Standings Position
                      </h2>
                      <p className="text-xs text-[#9BA8A0]">
                        {stats.currentRank
                          ? `Ranked #${stats.currentRank} of ${stats.totalRankedUsers} predictors with ${stats.totalPoints} points.`
                          : 'Submit and score your first over prediction to enter the standings.'}
                      </p>
                    </div>
                  </div>
                  <Link
                    href="/leaderboard"
                    className="rounded-md border border-[#1D603A] bg-[#102D20]/60 px-3.5 py-2 text-xs font-medium text-[#B7F34A] hover:bg-[#102D20] transition-colors shrink-0"
                  >
                    Open Leaderboard →
                  </Link>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {achievements.map((ach) => (
                    <div
                      key={ach.id}
                      className={`rounded-lg stadium-surface p-4 space-y-2 border-t-2 ${
                        ach.unlocked ? 'border-t-[#B7F34A]' : 'border-t-[#9BA8A0]/20 opacity-80'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-heading text-sm font-semibold text-[#F3F7F3]">
                          {ach.title}
                        </h3>
                        {ach.unlocked && <CheckCircle2 className="h-4 w-4 text-[#B7F34A] shrink-0" />}
                      </div>
                      <p className="text-xs text-[#9BA8A0] leading-relaxed">{ach.description}</p>
                      <div
                        className={`text-[11px] font-medium tabular-nums pt-1 ${
                          ach.unlocked ? 'text-[#B7F34A]' : 'text-[#9BA8A0]'
                        }`}
                      >
                        {ach.unlocked ? `Unlocked · ${ach.progressLabel}` : ach.progressLabel}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeTab === 'settings' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Profile Form */}
                <form
                  onSubmit={handleSaveProfile}
                  className="rounded-lg stadium-surface p-5 space-y-4"
                >
                  <div className="flex items-center gap-2 border-b border-[#9BA8A0]/15 pb-3">
                    <UserIcon className="h-4 w-4 text-[#B7F34A]" />
                    <h2 className="font-heading text-sm font-semibold text-[#F3F7F3]">
                      Profile Information
                    </h2>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="profile-name" className="block text-xs font-medium text-[#9BA8A0]">
                      Display Name
                    </label>
                    <input
                      id="profile-name"
                      type="text"
                      required
                      minLength={2}
                      maxLength={60}
                      value={nameInput}
                      onChange={(e) => setNameInput(e.target.value)}
                      className="w-full rounded-md border border-[#9BA8A0]/20 bg-[#070B09] px-3 py-2 text-sm text-[#F3F7F3] focus:border-[#B7F34A] focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="profile-username"
                      className="block text-xs font-medium text-[#9BA8A0]"
                    >
                      Username (optional)
                    </label>
                    <input
                      id="profile-username"
                      type="text"
                      value={usernameInput}
                      onChange={(e) => setUsernameInput(e.target.value)}
                      placeholder="cricket_fan"
                      className="w-full rounded-md border border-[#9BA8A0]/20 bg-[#070B09] px-3 py-2 text-sm text-[#F3F7F3] focus:border-[#B7F34A] focus:outline-none"
                    />
                    <p className="text-[11px] text-[#9BA8A0]/80">
                      3–24 characters: letters, numbers, or underscores.
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="profile-avatar"
                      className="block text-xs font-medium text-[#9BA8A0]"
                    >
                      Profile Picture URL (optional)
                    </label>
                    <input
                      id="profile-avatar"
                      type="text"
                      value={avatarUrlInput}
                      onChange={(e) => setAvatarUrlInput(e.target.value)}
                      placeholder="https://example.com/avatar.jpg"
                      className="w-full rounded-md border border-[#9BA8A0]/20 bg-[#070B09] px-3 py-2 text-sm text-[#F3F7F3] focus:border-[#B7F34A] focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="rounded-md bg-[#B7F34A] px-4 py-2 text-xs font-semibold text-[#070B09] hover:bg-[#c8f76e] disabled:opacity-60 transition-colors"
                  >
                    {savingProfile ? 'Saving...' : 'Save Profile'}
                  </button>
                </form>

                <div className="space-y-6">
                  {/* Notification Preferences */}
                  <form
                    onSubmit={handleSavePreferences}
                    className="rounded-lg stadium-surface p-5 space-y-4"
                  >
                    <div className="flex items-center gap-2 border-b border-[#9BA8A0]/15 pb-3">
                      <Bell className="h-4 w-4 text-[#B7F34A]" />
                      <h2 className="font-heading text-sm font-semibold text-[#F3F7F3]">
                        Notification Preferences
                      </h2>
                    </div>

                    <label className="flex items-start justify-between gap-3 cursor-pointer">
                      <div>
                        <div className="text-xs font-medium text-[#F3F7F3]">
                          Over Prediction Lock Reminders
                        </div>
                        <div className="text-[11px] text-[#9BA8A0]">
                          Highlight when a new over opens for predictions.
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={notifyOverLocks}
                        onChange={(e) => setNotifyOverLocks(e.target.checked)}
                        className="mt-0.5 h-4 w-4 accent-[#B7F34A]"
                      />
                    </label>

                    <label className="flex items-start justify-between gap-3 cursor-pointer">
                      <div>
                        <div className="text-xs font-medium text-[#F3F7F3]">
                          Innings Summary Alerts
                        </div>
                        <div className="text-[11px] text-[#9BA8A0]">
                          Surface AI innings highlights when an innings concludes.
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={notifyInningsSummary}
                        onChange={(e) => setNotifyInningsSummary(e.target.checked)}
                        className="mt-0.5 h-4 w-4 accent-[#B7F34A]"
                      />
                    </label>

                    <label className="flex items-start justify-between gap-3 cursor-pointer">
                      <div>
                        <div className="text-xs font-medium text-[#F3F7F3]">
                          Leaderboard Rank Changes
                        </div>
                        <div className="text-[11px] text-[#9BA8A0]">
                          Track movement after each scored over.
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={notifyRankChanges}
                        onChange={(e) => setNotifyRankChanges(e.target.checked)}
                        className="mt-0.5 h-4 w-4 accent-[#B7F34A]"
                      />
                    </label>

                    <button
                      type="submit"
                      disabled={savingPrefs}
                      className="rounded-md border border-[#1D603A] bg-[#102D20] px-4 py-2 text-xs font-semibold text-[#B7F34A] hover:bg-[#1D603A] hover:text-[#F3F7F3] disabled:opacity-60 transition-colors"
                    >
                      {savingPrefs ? 'Saving...' : 'Save Preferences'}
                    </button>
                  </form>

                  {/* Password Update */}
                  <form
                    onSubmit={handleChangePassword}
                    className="rounded-lg stadium-surface p-5 space-y-4"
                  >
                    <div className="flex items-center justify-between border-b border-[#9BA8A0]/15 pb-3">
                      <div className="flex items-center gap-2">
                        <Lock className="h-4 w-4 text-[#B7F34A]" />
                        <h2 className="font-heading text-sm font-semibold text-[#F3F7F3]">
                          Change Password
                        </h2>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowPasswords((v) => !v)}
                        className="inline-flex items-center gap-1 text-[11px] text-[#9BA8A0] hover:text-[#F3F7F3]"
                      >
                        {showPasswords ? (
                          <EyeOff className="h-3.5 w-3.5" />
                        ) : (
                          <Eye className="h-3.5 w-3.5" />
                        )}
                        {showPasswords ? 'Hide' : 'Show'}
                      </button>
                    </div>

                    <div className="space-y-3">
                      <input
                        type={showPasswords ? 'text' : 'password'}
                        required
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        placeholder="Current password"
                        aria-label="Current password"
                        className="w-full rounded-md border border-[#9BA8A0]/20 bg-[#070B09] px-3 py-2 text-sm text-[#F3F7F3] focus:border-[#B7F34A] focus:outline-none"
                      />
                      <input
                        type={showPasswords ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="New password (min 6 characters)"
                        aria-label="New password"
                        className="w-full rounded-md border border-[#9BA8A0]/20 bg-[#070B09] px-3 py-2 text-sm text-[#F3F7F3] focus:border-[#B7F34A] focus:outline-none"
                      />
                      <input
                        type={showPasswords ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Confirm new password"
                        aria-label="Confirm new password"
                        className="w-full rounded-md border border-[#9BA8A0]/20 bg-[#070B09] px-3 py-2 text-sm text-[#F3F7F3] focus:border-[#B7F34A] focus:outline-none"
                      />
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <button
                        type="submit"
                        disabled={savingPassword}
                        className="rounded-md border border-[#9BA8A0]/25 px-4 py-2 text-xs font-semibold text-[#F3F7F3] hover:border-[#B7F34A] disabled:opacity-60 transition-colors"
                      >
                        {savingPassword ? 'Updating...' : 'Update Password'}
                      </button>
                      {profileUser.role === 'ADMIN' && (
                        <Link
                          href="/admin"
                          className="inline-flex items-center gap-1 text-xs text-[#B7F34A] hover:underline"
                        >
                          <Shield className="h-3.5 w-3.5" />
                          Admin Console
                        </Link>
                      )}
                    </div>
                  </form>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export default function AccountPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[calc(100vh-4rem)] broadcast-pitch-bg">
          <div className="mx-auto max-w-5xl px-4 sm:px-6 py-8">
            <div className="h-40 rounded-lg stadium-surface animate-pulse" />
          </div>
        </div>
      }
    >
      <AccountContent />
    </Suspense>
  );
}
