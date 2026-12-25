'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, LifeBuoy, Loader2, Send } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/lib/api';

type Category = 'technical' | 'predictions' | 'account' | 'feedback';

export default function SupportPage() {
  const { user, token } = useAuth();
  const [apiStatus, setApiStatus] = useState<'checking' | 'online' | 'offline'>('checking');

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [category, setCategory] = useState<Category>('technical');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ticketResult, setTicketResult] = useState<{
    id: string;
    status: string;
    createdAt: string;
  } | null>(null);

  useEffect(() => {
    if (user) {
      setName((prev) => prev || user.name);
      setEmail((prev) => prev || user.email);
    }
  }, [user]);

  useEffect(() => {
    apiFetch<{ status: string }>('/api/health')
      .then((res) => setApiStatus(res.status === 'ok' ? 'online' : 'offline'))
      .catch(() => setApiStatus('offline'));
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiFetch<{ ticket: { id: string; status: string; createdAt: string } }>(
        '/api/support',
        {
          method: 'POST',
          token,
          body: JSON.stringify({ name, email, category, subject, message }),
        }
      );
      setTicketResult(res.ticket);
      setSubject('');
      setMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit support request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] broadcast-pitch-bg">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 py-10 space-y-8">
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#9BA8A0]/15 pb-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-medium text-[#B7F34A]">
              <LifeBuoy className="h-3.5 w-3.5" />
              <span>Support &amp; Diagnostics</span>
            </div>
            <h1 className="font-heading text-2xl sm:text-3xl font-semibold tracking-tight text-[#F3F7F3]">
              Contact Support
            </h1>
            <p className="text-sm text-[#9BA8A0] max-w-xl leading-relaxed">
              Report a bug, ask about prediction scoring, or share feedback on the live matchday
              experience.
            </p>
          </div>

          <div className="rounded-md border border-[#9BA8A0]/15 bg-[#0B1711] px-3.5 py-2 text-xs shrink-0">
            <div className="text-[11px] text-[#9BA8A0]">Platform API Status</div>
            <div className="mt-0.5 flex items-center gap-2 font-medium text-[#F3F7F3]">
              <span
                className={`h-2 w-2 rounded-full ${
                  apiStatus === 'online'
                    ? 'bg-[#B7F34A]'
                    : apiStatus === 'offline'
                    ? 'bg-[#FF4545]'
                    : 'bg-[#9BA8A0] animate-pulse'
                }`}
              />
              {apiStatus === 'online'
                ? 'Operational'
                : apiStatus === 'offline'
                ? 'Unavailable'
                : 'Checking...'}
            </div>
          </div>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 rounded-lg stadium-surface p-5 sm:p-6">
            {ticketResult ? (
              <div className="py-6 space-y-4">
                <div className="flex items-center gap-2.5 text-[#B7F34A]">
                  <CheckCircle2 className="h-5 w-5" />
                  <h2 className="font-heading text-base font-semibold text-[#F3F7F3]">
                    Support Request Received
                  </h2>
                </div>
                <p className="text-xs sm:text-sm text-[#9BA8A0] leading-relaxed">
                  Your message has been logged in our system. Reference ID:{' '}
                  <code className="rounded bg-[#070B09] px-2 py-0.5 text-[#B7F34A]">
                    {ticketResult.id}
                  </code>
                </p>
                <div className="flex items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setTicketResult(null)}
                    className="rounded-md bg-[#B7F34A] px-4 py-2 text-xs font-semibold text-[#070B09] hover:bg-[#c8f76e] transition-colors"
                  >
                    Submit Another Request
                  </button>
                  <Link
                    href="/matches/demo"
                    className="rounded-md border border-[#9BA8A0]/20 px-4 py-2 text-xs font-medium text-[#F3F7F3] hover:border-[#1D603A] transition-colors"
                  >
                    Return to Match Centre
                  </Link>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <h2 className="font-heading text-base font-semibold text-[#F3F7F3]">
                  Send a Support Request
                </h2>

                {error && (
                  <div
                    role="alert"
                    className="rounded-md border border-[#FF4545]/40 bg-[#FF4545]/10 px-3.5 py-2.5 text-xs text-[#FF4545]"
                  >
                    {error}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label htmlFor="support-name" className="block text-xs font-medium text-[#9BA8A0]">
                      Name
                    </label>
                    <input
                      id="support-name"
                      type="text"
                      required
                      minLength={2}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Your name"
                      className="w-full rounded-md border border-[#9BA8A0]/20 bg-[#070B09] px-3 py-2 text-sm text-[#F3F7F3] focus:border-[#B7F34A] focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="support-email" className="block text-xs font-medium text-[#9BA8A0]">
                      Email
                    </label>
                    <input
                      id="support-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full rounded-md border border-[#9BA8A0]/20 bg-[#070B09] px-3 py-2 text-sm text-[#F3F7F3] focus:border-[#B7F34A] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="support-category"
                      className="block text-xs font-medium text-[#9BA8A0]"
                    >
                      Topic
                    </label>
                    <select
                      id="support-category"
                      value={category}
                      onChange={(e) => setCategory(e.target.value as Category)}
                      className="w-full rounded-md border border-[#9BA8A0]/20 bg-[#070B09] px-3 py-2 text-sm text-[#F3F7F3] focus:border-[#B7F34A] focus:outline-none"
                    >
                      <option value="technical">Technical / Live Stream</option>
                      <option value="predictions">Predictions &amp; Leaderboard</option>
                      <option value="account">Account &amp; Login</option>
                      <option value="feedback">Product Feedback</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="support-subject"
                      className="block text-xs font-medium text-[#9BA8A0]"
                    >
                      Subject
                    </label>
                    <input
                      id="support-subject"
                      type="text"
                      required
                      minLength={4}
                      maxLength={120}
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      placeholder="Brief summary"
                      className="w-full rounded-md border border-[#9BA8A0]/20 bg-[#070B09] px-3 py-2 text-sm text-[#F3F7F3] focus:border-[#B7F34A] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="support-message" className="block text-xs font-medium text-[#9BA8A0]">
                    Message
                  </label>
                  <textarea
                    id="support-message"
                    required
                    minLength={10}
                    maxLength={2000}
                    rows={5}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Describe what happened, including any match or over details if relevant..."
                    className="w-full rounded-md border border-[#9BA8A0]/20 bg-[#070B09] px-3 py-2 text-sm text-[#F3F7F3] focus:border-[#B7F34A] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 rounded-md bg-[#B7F34A] px-4 py-2.5 text-xs font-semibold text-[#070B09] hover:bg-[#c8f76e] disabled:opacity-60 transition-colors"
                >
                  {submitting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                  {submitting ? 'Submitting...' : 'Submit Request'}
                </button>
              </form>
            )}
          </div>

          <aside className="space-y-4">
            <div className="rounded-lg stadium-surface p-5 space-y-3">
              <h2 className="font-heading text-sm font-semibold text-[#F3F7F3]">Quick Resources</h2>
              <ul className="space-y-2 text-xs text-[#9BA8A0]">
                <li>
                  <Link href="/faq" className="text-[#B7F34A] hover:underline">
                    Frequently Asked Questions →
                  </Link>
                </li>
                <li>
                  <Link href="/how-it-works" className="text-[#B7F34A] hover:underline">
                    How Predictions &amp; Replay Work →
                  </Link>
                </li>
                <li>
                  <Link href="/leaderboard" className="text-[#B7F34A] hover:underline">
                    Live Standings →
                  </Link>
                </li>
                <li>
                  <Link href="/account" className="text-[#B7F34A] hover:underline">
                    My Account &amp; Settings →
                  </Link>
                </li>
              </ul>
            </div>

            <div className="rounded-lg stadium-surface p-5 space-y-2 text-xs text-[#9BA8A0]">
              <h2 className="font-heading text-sm font-semibold text-[#F3F7F3]">
                Before Submitting
              </h2>
              <p className="leading-relaxed">
                If a live scoreboard appears paused, check the WebSocket indicator in the Match
                Centre header. Reconnecting automatically replays missed deliveries from the last
                sequence number.
              </p>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
