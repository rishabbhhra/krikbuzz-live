'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Lock, CheckCircle2, Target, Loader2 } from 'lucide-react';
import { PredictionBucket, PredictionDTO, ScoreSnapshotDTO } from '@krikbuzz/shared';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { ApiError, apiFetch } from '@/lib/api';

const BUCKET_OPTIONS: Array<{ value: PredictionBucket; label: string; hint: string; accent: string }> = [
  { value: '0-5', label: '0–5 Runs', hint: 'Tight / wicket', accent: 'hover:border-sky-500/60 hover:bg-sky-950/30' },
  { value: '6-10', label: '6–10 Runs', hint: 'Balanced over', accent: 'hover:border-emerald-500/60 hover:bg-emerald-950/30' },
  { value: '11+', label: '11+ Runs', hint: 'Power hitting', accent: 'hover:border-amber-500/60 hover:bg-amber-950/30' },
];

interface PredictionPanelProps {
  matchId: string;
  score: ScoreSnapshotDTO | null;
  predictions: PredictionDTO[];
  onPredictionCreated: (prediction: PredictionDTO) => void;
}

export function PredictionPanel({
  matchId,
  score,
  predictions,
  onPredictionCreated,
}: PredictionPanelProps) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [submitting, setSubmitting] = useState(false);

  if (!score) return null;

  // Users predict the next unstarted over:
  // If ballsInOver === 0, the upcoming over (overs + 1) hasn't started yet!
  // If ballsInOver > 0, overs + 1 is locked, so next predictable over is overs + 2.
  const isCurrentOverLocked = score.ballsInOver > 0;
  const targetOver = isCurrentOverLocked ? score.overs + 2 : score.overs + 1;
  const canPredictOver = targetOver <= score.maxOvers;

  const currentOverPrediction = predictions.find(
    (p) => p.innings === score.inningsNumber && p.over === targetOver
  );

  const recentScored = predictions.filter((p) => p.status === 'SCORED').slice(0, 3);

  const handlePredict = async (bucket: PredictionBucket) => {
    if (!user) return;
    setSubmitting(true);
    try {
      const res = await apiFetch<{ prediction: PredictionDTO }>(
        `/api/matches/${matchId}/predictions`,
        {
          method: 'POST',
          body: JSON.stringify({
            innings: score.inningsNumber,
            over: targetOver,
            bucket,
          }),
        }
      );
      onPredictionCreated(res.prediction);
      showToast(`Predicted ${bucket} runs for Over ${targetOver}!`, 'success');
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Failed to submit prediction';
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="rounded-xl border border-slate-800 bg-[#0d1523] p-5 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Target className="h-4 w-4 text-emerald-400" />
          <h3 className="text-sm font-semibold text-white">Over Prediction Engine</h3>
        </div>
        <span
          className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium ${
            isCurrentOverLocked
              ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
              : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
          }`}
        >
          {isCurrentOverLocked ? (
            <>
              <Lock className="h-3 w-3" />
              Over {score.overs + 1} Locked
            </>
          ) : (
            <>Open for Over {targetOver}</>
          )}
        </span>
      </div>

      {/* Visual 6-ball current over tracker */}
      <div className="flex items-center justify-between rounded-lg border border-slate-800/80 bg-slate-900/50 px-3 py-2">
        <span className="text-[11px] font-medium text-slate-400">
          Over {score.overs + 1} Progress
        </span>
        <div className="flex items-center gap-1.5" aria-label={`Over ${score.overs + 1}: ${score.ballsInOver} of 6 legal balls bowled`}>
          {Array.from({ length: 6 }, (_, i) => (
            <span
              key={i}
              className={`h-2.5 w-2.5 rounded-full transition-colors ${
                i < score.ballsInOver
                  ? 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.6)]'
                  : 'border border-slate-600 bg-slate-950'
              }`}
            />
          ))}
          <span className="ml-1 font-mono text-[11px] text-slate-300">
            {score.ballsInOver}/6
          </span>
        </div>
      </div>

      {!user ? (
        <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-4 text-center space-y-2">
          <p className="text-xs text-slate-400">
            Sign in to predict runs in Over {targetOver} and earn leaderboard points (10 pts exact, 3 pts adjacent).
          </p>
          <p className="text-[11px] text-slate-500">
            {isCurrentOverLocked
              ? `Deadline: ${6 - score.ballsInOver} legal ball(s) left in Over ${score.overs + 1} before Over ${targetOver} locks.`
              : `Deadline: Locks as soon as Over ${targetOver} begins.`}
          </p>
          <Link
            href="/login"
            className="inline-block rounded-md bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
          >
            Login to Predict
          </Link>
        </div>
      ) : !canPredictOver ? (
        <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-3 text-xs text-slate-400">
          Final over of the innings is underway. Waiting for next innings.
        </div>
      ) : currentOverPrediction ? (
        <div className="rounded-lg border border-emerald-500/30 bg-emerald-950/30 p-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
            <div>
              <div className="text-xs font-medium text-white">
                Innings {score.inningsNumber} • Over {targetOver} Locked In
              </div>
              <div className="text-[11px] text-slate-400">
                Your prediction: <strong className="text-emerald-300">{currentOverPrediction.bucket} runs</strong>
              </div>
            </div>
          </div>
          <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-300">
            {currentOverPrediction.status}
          </span>
        </div>
      ) : (
        <div className="space-y-2.5">
          <div className="space-y-0.5">
            <p className="text-xs text-slate-400">
              Predict total runs in <strong className="text-slate-200">Innings {score.inningsNumber}, Over {targetOver}</strong>:
            </p>
            <p className="text-[11px] text-slate-500">
              {isCurrentOverLocked
                ? `Deadline: ${6 - score.ballsInOver} legal ball(s) left in Over ${score.overs + 1} before Over ${targetOver} locks.`
                : `Deadline: Locks on the first delivery of Over ${targetOver}.`}
            </p>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {BUCKET_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                disabled={submitting}
                onClick={() => handlePredict(opt.value)}
                className={`flex flex-col items-center rounded-lg border border-slate-700 bg-slate-900/80 px-2.5 py-3 text-center disabled:opacity-50 transition-all ${opt.accent}`}
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin text-emerald-400" />
                ) : (
                  <>
                    <span className="text-xs font-bold text-white">{opt.label}</span>
                    <span className="text-[10px] text-slate-400 mt-0.5">{opt.hint}</span>
                  </>
                )}
              </button>
            ))}
          </div>
        </div>
      )}

      {recentScored.length > 0 && (
        <div className="border-t border-slate-800 pt-3 space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Recent Results
          </div>
          <div className="space-y-1.5">
            {recentScored.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between rounded bg-slate-900/60 px-2.5 py-1.5 text-xs"
              >
                <span className="text-slate-300">
                  Inn {p.innings} Ov {p.over}: <strong className="text-white">{p.bucket}</strong>
                </span>
                <span className="text-slate-400">
                  Actual: <strong className="text-slate-200">{p.actualRuns}</strong> ({p.actualBucket})
                </span>
                <span
                  className={`font-bold ${
                    p.pointsAwarded === 10
                      ? 'text-emerald-400'
                      : p.pointsAwarded === 3
                      ? 'text-amber-400'
                      : 'text-slate-500'
                  }`}
                >
                  +{p.pointsAwarded} pts
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
