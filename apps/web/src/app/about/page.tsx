import React from 'react';
import { Cpu, Database, Radio, ShieldCheck } from 'lucide-react';

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-10 space-y-8">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold text-white">About Krikbuzz Live</h1>
        <p className="text-sm text-slate-400 leading-relaxed">
          Krikbuzz Live is a production-oriented real-time cricket match centre engineered for
          deterministic scoring, resilient WebSocket delivery, and database-grounded AI.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-xl border border-slate-800 bg-[#0d1523] p-5 space-y-2">
          <Radio className="h-5 w-5 text-emerald-400" />
          <h2 className="text-base font-semibold text-white">WebSocket Replay &amp; Deduplication</h2>
          <p className="text-xs text-slate-400 leading-relaxed">
            Clients connect to <code className="text-emerald-300">/ws?matchId=demo&amp;since=&lt;seq&gt;</code>.
            Missed deliveries are replayed from PostgreSQL in ascending sequence order while buffering live
            Redis Pub/Sub events to guarantee zero gaps and zero duplicates.
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0d1523] p-5 space-y-2">
          <Database className="h-5 w-5 text-emerald-400" />
          <h2 className="text-base font-semibold text-white">Normalized PostgreSQL &amp; Prisma</h2>
          <p className="text-xs text-slate-400 leading-relaxed">
            Every ball, batting/bowling scorecard, over prediction, leaderboard entry, and chat message
            is persisted transactionally with unique sequence and per-over prediction constraints.
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0d1523] p-5 space-y-2">
          <Cpu className="h-5 w-5 text-emerald-400" />
          <h2 className="text-base font-semibold text-white">Non-Blocking AI &amp; Guardrails</h2>
          <p className="text-xs text-slate-400 leading-relaxed">
            Ball commentary is generated asynchronously after the live ball event is broadcast.
            &ldquo;Ask the Match&rdquo; queries PostgreSQL first and passes only verified facts to Gemini,
            with deterministic fallbacks when no API key is configured.
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0d1523] p-5 space-y-2">
          <ShieldCheck className="h-5 w-5 text-emerald-400" />
          <h2 className="text-base font-semibold text-white">Security &amp; Moderation</h2>
          <p className="text-xs text-slate-400 leading-relaxed">
            JWT authentication with bcrypt hashing, backend-enforced FAN/ADMIN RBAC, Redis sliding-window
            chat rate limiting (5 messages / 10s), and AI + deterministic chat moderation returning HTTP 422.
          </p>
        </div>
      </div>
    </div>
  );
}
