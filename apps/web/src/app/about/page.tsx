import React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 py-12 space-y-12">
      {/* About Krikbuzz Live */}
      <section className="space-y-4 border-b border-[#9BA8A0]/15 pb-8">
        <div className="text-xs font-bold uppercase tracking-widest text-[#B7F34A]">
          About Krikbuzz Live
        </div>
        <h1 className="font-score text-4xl sm:text-5xl font-bold uppercase tracking-tight text-[#F3F7F3]">
          A Real-Time Cricket Match Centre Built for Depth and Reliability
        </h1>
        <p className="text-base text-[#9BA8A0] leading-relaxed max-w-3xl">
          Krikbuzz Live is an interactive cricket broadcast and analytics platform where fans follow
          ball-by-ball action, read live commentary, test their instincts with over-by-over predictions,
          explore match statistics, and ask questions grounded directly in the match scorecard.
        </p>
      </section>

      {/* Our Vision */}
      <section className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
        <div className="md:col-span-4">
          <h2 className="font-score text-2xl font-bold uppercase tracking-wide text-[#F3F7F3]">
            Our Vision
          </h2>
        </div>
        <div className="md:col-span-8 space-y-3 text-sm text-[#9BA8A0] leading-relaxed">
          <p>
            Following a live cricket match online often means refreshing pages after a wicket falls,
            losing track of deliveries on an unstable mobile connection, or reading vague commentary
            disconnected from the actual numbers.
          </p>
          <p>
            Our goal with Krikbuzz Live is to bring the clarity of a television broadcast together with
            dependable real-time engineering—so every ball arrives in order, every statistic matches
            the official scorecard, and fans can participate alongside the match without friction.
          </p>
        </div>
      </section>

      {/* What You Can Do */}
      <section className="space-y-5">
        <div className="border-b border-[#9BA8A0]/15 pb-3">
          <h2 className="font-score text-2xl font-bold uppercase tracking-wide text-[#F3F7F3]">
            What You Can Do
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-lg stadium-surface p-5 space-y-2">
            <h3 className="text-sm font-bold text-[#F3F7F3]">Live Scores &amp; Ball-by-Ball Updates</h3>
            <p className="text-xs text-[#9BA8A0] leading-relaxed">
              Watch runs, wickets, legal-ball overs, run rates, batting and bowling scorecards, and
              over-by-over timelines update automatically after every delivery.
            </p>
          </div>

          <div className="rounded-lg stadium-surface p-5 space-y-2">
            <h3 className="text-sm font-bold text-[#F3F7F3]">AI Commentary &amp; Innings Summaries</h3>
            <p className="text-xs text-[#9BA8A0] leading-relaxed">
              Read concise commentary generated for every ball without delaying score updates, plus
              completed-innings summaries with three key highlights.
            </p>
          </div>

          <div className="rounded-lg stadium-surface p-5 space-y-2">
            <h3 className="text-sm font-bold text-[#F3F7F3]">Ask the Match</h3>
            <p className="text-xs text-[#9BA8A0] leading-relaxed">
              Ask questions such as who the top scorer is, how many wickets have fallen, or what
              happened in the previous over. Answers are computed from stored match records so
              numbers are never guessed.
            </p>
          </div>

          <div className="rounded-lg stadium-surface p-5 space-y-2">
            <h3 className="text-sm font-bold text-[#F3F7F3]">Match Analytics</h3>
            <p className="text-xs text-[#9BA8A0] leading-relaxed">
              Track over-by-over run progression with Manhattan and Run Worm charts, active crease
              partnerships, win probability projections, and batter comparisons.
            </p>
          </div>

          <div className="rounded-lg stadium-surface p-5 space-y-2">
            <h3 className="text-sm font-bold text-[#F3F7F3]">Over Predictions &amp; Leaderboards</h3>
            <p className="text-xs text-[#9BA8A0] leading-relaxed">
              Predict whether the next over will yield 0–5, 6–10, or 11+ runs before it begins. Earn
              10 points for an exact call or 3 points for an adjacent bucket on the live leaderboard.
            </p>
          </div>

          <div className="rounded-lg stadium-surface p-5 space-y-2">
            <h3 className="text-sm font-bold text-[#F3F7F3]">Moderated Fan Chat</h3>
            <p className="text-xs text-[#9BA8A0] leading-relaxed">
              Discuss the match in real time with other fans. Automated moderation keeps conversations
              welcoming while server-side rate limiting prevents spam.
            </p>
          </div>
        </div>
      </section>

      {/* Technology Behind the Platform */}
      <section className="space-y-5">
        <div className="border-b border-[#9BA8A0]/15 pb-3">
          <h2 className="font-score text-2xl font-bold uppercase tracking-wide text-[#F3F7F3]">
            Technology Behind the Platform
          </h2>
        </div>

        <div className="divide-y divide-[#9BA8A0]/15 rounded-lg stadium-surface">
          <div className="p-5 grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-4 text-sm font-bold text-[#F3F7F3]">
              WebSockets &amp; Missed-Ball Recovery
            </div>
            <p className="md:col-span-8 text-xs text-[#9BA8A0] leading-relaxed">
              Every delivery carries an increasing sequence number. If your connection drops or you
              refresh the page, your browser reconnects with its last received sequence number and
              automatically recovers every missed ball in order without duplicates.
            </p>
          </div>

          <div className="p-5 grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-4 text-sm font-bold text-[#F3F7F3]">
              PostgreSQL &amp; Redis
            </div>
            <p className="md:col-span-8 text-xs text-[#9BA8A0] leading-relaxed">
              PostgreSQL stores matches, ball sequences, scorecards, predictions, and chat history
              transactionally so data stays consistent. Redis distributes live events across server
              instances via Pub/Sub and enforces fair chat rate limits.
            </p>
          </div>

          <div className="p-5 grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-4 text-sm font-bold text-[#F3F7F3]">
              Grounded AI Integration
            </div>
            <p className="md:col-span-8 text-xs text-[#9BA8A0] leading-relaxed">
              Google Gemini powers ball commentary, chat moderation, and Ask the Match. Statistics are
              always queried and calculated by the backend first—AI is never allowed to invent
              scores, and deterministic fallbacks keep every feature working even without an API key.
            </p>
          </div>

          <div className="p-5 grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-4 text-sm font-bold text-[#F3F7F3]">
              Authentication &amp; Security
            </div>
            <p className="md:col-span-8 text-xs text-[#9BA8A0] leading-relaxed">
              Accounts use bcrypt password hashing and signed JWT tokens. Role-based permissions
              (Fan and Admin) and over-locking rules are enforced on the server, and blocked chat
              messages are rejected with HTTP 422 before reaching other users.
            </p>
          </div>
        </div>
      </section>

      {/* Built for Cricket Fans */}
      <section className="rounded-lg stadium-surface border-[#1D603A] p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <h2 className="font-score text-2xl font-bold uppercase tracking-wide text-[#F3F7F3]">
            Built for Cricket Fans
          </h2>
          <p className="text-sm text-[#9BA8A0] leading-relaxed">
            Whether you are checking a quick run rate on mobile or tracking every ball on desktop,
            Krikbuzz Live is designed to keep the match clear, responsive, and interactive. Jump
            into the continuous demo match to see it in action.
          </p>
        </div>
        <Link
          href="/matches/demo"
          className="shrink-0 inline-flex items-center gap-2 rounded-md bg-[#B7F34A] px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider text-[#070B09] hover:bg-[#c8f76e] transition-colors"
        >
          Open Live Match
          <ArrowRight className="h-4 w-4" />
        </Link>
      </section>
    </div>
  );
}
