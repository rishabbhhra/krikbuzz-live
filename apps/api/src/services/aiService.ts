import { BallDTO, ScoreSnapshotDTO, calculateEconomy, calculateRunRate, calculateStrikeRate } from '@krikbuzz/shared';
import { env } from '../config/env.js';
import { prisma } from '../lib/prisma.js';

export interface AIProvider {
  readonly name: string;
  isAvailable(): boolean;
  generateText(prompt: string, systemInstruction?: string): Promise<string | null>;
}

export class GeminiAIProvider implements AIProvider {
  public readonly name = 'gemini';

  isAvailable(): boolean {
    return Boolean(env.geminiApiKey && env.geminiApiKey.trim().length > 10);
  }

  async generateText(prompt: string, systemInstruction?: string): Promise<string | null> {
    if (!this.isAvailable()) return null;

    for (let attempt = 0; attempt < 2; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3500);
      const startedAt = Date.now();

      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          env.geminiModel
        )}:generateContent?key=${encodeURIComponent(env.geminiApiKey)}`;

        const body: Record<string, unknown> = {
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.3,
            maxOutputTokens: 180,
          },
        };

        if (systemInstruction) {
          body.systemInstruction = { parts: [{ text: systemInstruction }] };
        }

        const response = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
          signal: controller.signal,
        });

        aiMetrics.recordLatency(Date.now() - startedAt, response.ok);

        if (!response.ok) {
          if (response.status >= 500 && attempt === 0) continue;
          return null;
        }

        const data = (await response.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };

        const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        return text || null;
      } catch {
        aiMetrics.recordLatency(Date.now() - startedAt, false);
        if (attempt === 0) continue;
        return null;
      } finally {
        clearTimeout(timer);
      }
    }
    return null;
  }
}

export const aiMetrics = {
  totalCalls: 0,
  successCalls: 0,
  fallbackCalls: 0,
  lastLatencyMs: 0,
  avgLatencyMs: 0,
  recordLatency(ms: number, ok: boolean) {
    this.totalCalls += 1;
    if (ok) this.successCalls += 1;
    this.lastLatencyMs = ms;
    this.avgLatencyMs = Math.round(((this.avgLatencyMs * (this.totalCalls - 1)) + ms) / this.totalCalls);
  },
};

let activeProvider: AIProvider = new GeminiAIProvider();

export function setAIProvider(provider: AIProvider): void {
  activeProvider = provider;
}

export function getAIProvider(): AIProvider {
  return activeProvider;
}

export function deterministicCommentary(ball: BallDTO, score: ScoreSnapshotDTO): string {
  const overLabel = `${ball.overNumber - 1}.${ball.ballNumber}`;
  if (ball.isWicket) {
    return `OUT! ${ball.bowlerName} strikes at ${overLabel}! ${ball.batterName} departs (${ball.wicketType ?? 'Out'}). ${score.battingTeam} are ${score.totalRuns}/${score.wickets}.`;
  }
  if (ball.extraType === 'WIDE') {
    return `Wide ball from ${ball.bowlerName}, drifting down the leg side. One extra added to ${score.battingTeam}'s total.`;
  }
  if (ball.extraType === 'NO_BALL') {
    return `No-ball! ${ball.bowlerName} oversteps${ball.runs > 0 ? ` and ${ball.batterName} punishes it for ${ball.runs}` : ''}. Free hit coming up!`;
  }
  if (ball.isSix) {
    return `MAXIMUM! ${ball.batterName} launches ${ball.bowlerName} high over the ropes for a towering SIX!`;
  }
  if (ball.isFour) {
    return `FOUR! Crisp timing from ${ball.batterName}, threading the gap off ${ball.bowlerName} to the boundary.`;
  }
  if (ball.runs === 0) {
    return `Good length from ${ball.bowlerName}, ${ball.batterName} defends solidly. Dot ball.`;
  }
  if (ball.runs === 1) {
    return `${ball.batterName} works it into the gap off ${ball.bowlerName} for a quick single.`;
  }
  if (ball.runs === 2) {
    return `Well placed by ${ball.batterName}! Good running between the wickets for a couple.`;
  }
  return `${ball.batterName} drives cleanly and they sprint back for three runs off ${ball.bowlerName}.`;
}

export async function generateBallCommentary(
  ball: BallDTO,
  score: ScoreSnapshotDTO
): Promise<{ text: string; source: 'GEMINI' | 'FALLBACK' }> {
  if (activeProvider.isAvailable()) {
    const prompt = [
      `Generate ONE concise, vivid cricket commentary sentence (max 25 words) for this delivery.`,
      `Do NOT invent any stats not listed below.`,
      `Ball: Over ${ball.overNumber - 1}.${ball.ballNumber}, Bowler: ${ball.bowlerName}, Batter: ${ball.batterName}.`,
      `Outcome: ${ball.isWicket ? `WICKET (${ball.wicketType})` : `${ball.runs} runs, ${ball.extras} extras (${ball.extraType})`}.`,
      `Match Score: ${score.battingTeam} ${score.totalRuns}/${score.wickets} in ${score.oversDisplay} overs.`,
    ].join('\n');

    const aiText = await activeProvider.generateText(
      prompt,
      'You are a professional cricket broadcaster. Return only one crisp commentary sentence.'
    );
    if (aiText) {
      return { text: aiText.replace(/^["']|["']$/g, ''), source: 'GEMINI' };
    }
  }

  return {
    text: deterministicCommentary(ball, score),
    source: 'FALLBACK',
  };
}

const BLOCKED_PATTERNS: Array<{ pattern: RegExp; reason: string }> = [
  { pattern: /\b(kill\s+you|murder\s+you|bomb\s+the|shoot\s+you|die\s+in)\b/i, reason: 'Threatening or violent language is not allowed.' },
  { pattern: /\b(f+u+c+k+\s+you|motherfucker|bitch|cunt|whore|slut)\b/i, reason: 'Abusive profanity is not allowed in fan chat.' },
  { pattern: /\b(nigger|faggot|kike|chink|spic|retard)\b/i, reason: 'Hate speech or slurs are strictly prohibited.' },
];

export function deterministicModerateMessage(text: string): { allowed: boolean; reason?: string } {
  for (const rule of BLOCKED_PATTERNS) {
    if (rule.pattern.test(text)) {
      return { allowed: false, reason: rule.reason };
    }
  }
  return { allowed: true };
}

export async function moderateChatMessage(text: string): Promise<{ allowed: boolean; reason?: string }> {
  const deterministic = deterministicModerateMessage(text);
  if (!deterministic.allowed) {
    return deterministic;
  }

  if (activeProvider.isAvailable()) {
    const prompt = `Classify this live cricket fan chat message. Allow normal cricket banter, excitement, and mild frustration about players/umpires. Block ONLY abusive, hateful, threatening, or clearly harmful content.
Message: "${text.replace(/"/g, '\\"')}"
Reply strictly with JSON: {"allowed": true} or {"allowed": false, "reason": "short reason"}`;

    const res = await activeProvider.generateText(prompt);
    if (res) {
      try {
        const jsonMatch = res.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0]) as { allowed?: boolean; reason?: string };
          if (parsed.allowed === false) {
            return {
              allowed: false,
              reason: parsed.reason || 'Message flagged by AI moderation.',
            };
          }
        }
      } catch {
        // Fallback to deterministic result on malformed AI output
      }
    }
  }

  return { allowed: true };
}

export interface GroundedMatchFacts {
  matchTitle: string;
  tournament: string;
  venue: string;
  inningsNumber: number;
  battingTeam: string;
  bowlingTeam: string;
  totalRuns: number;
  wickets: number;
  oversDisplay: string;
  legalDeliveriesBowled: number;
  runRate: number;
  target: number | null;
  requiredRunRate: number | null;
  topScorer: { playerName: string; runs: number; balls: number; fours: number; sixes: number; strikeRate: number } | null;
  highestStrikeRateBatter: { playerName: string; runs: number; balls: number; strikeRate: number } | null;
  topBowler: { playerName: string; wickets: number; runsConceded: number; oversDisplay: string; economy: number } | null;
  currentBatters: Array<{ playerName: string; runs: number; balls: number; isOnStrike: boolean }>;
  currentPartnershipRuns: number;
  lastCompletedOver: { overNumber: number; runs: number; wickets: number; ballByBall: string } | null;
}

export async function gatherGroundedMatchFacts(matchId: string): Promise<GroundedMatchFacts | null> {
  const match = await prisma.match.findUnique({
    where: { id: matchId },
    include: {
      innings: {
        orderBy: { inningsNumber: 'desc' },
        take: 1,
        include: {
          battingStats: { orderBy: { battingOrder: 'asc' } },
          bowlingStats: true,
        },
      },
    },
  });

  if (!match || match.innings.length === 0) return null;

  const inn = match.innings[0];
  const runRate = calculateRunRate(inn.totalRuns, inn.overs, inn.ballsInOver);
  let requiredRunRate: number | null = null;
  if (inn.target !== null) {
    const remainingRuns = Math.max(0, inn.target - inn.totalRuns);
    const remainingBalls = match.maxOvers * 6 - (inn.overs * 6 + inn.ballsInOver);
    requiredRunRate = remainingBalls > 0 ? Number(((remainingRuns / remainingBalls) * 6).toFixed(2)) : null;
  }

  const sortedBatters = [...inn.battingStats].sort((a, b) => b.runs - a.runs || a.balls - b.balls);
  const topB = sortedBatters[0];
  const topScorer = topB && topB.balls > 0
    ? {
        playerName: topB.playerName,
        runs: topB.runs,
        balls: topB.balls,
        fours: topB.fours,
        sixes: topB.sixes,
        strikeRate: calculateStrikeRate(topB.runs, topB.balls),
      }
    : null;

  const sortedByStrikeRate = [...inn.battingStats]
    .filter((b) => b.balls > 0)
    .sort((a, b) => calculateStrikeRate(b.runs, b.balls) - calculateStrikeRate(a.runs, a.balls));
  const topSr = sortedByStrikeRate[0];
  const highestStrikeRateBatter = topSr
    ? {
        playerName: topSr.playerName,
        runs: topSr.runs,
        balls: topSr.balls,
        strikeRate: calculateStrikeRate(topSr.runs, topSr.balls),
      }
    : null;

  const sortedBowlers = [...inn.bowlingStats].sort(
    (a, b) => b.wickets - a.wickets || a.runsConceded - b.runsConceded
  );
  const topBowl = sortedBowlers[0];
  const topBowler = topBowl && (topBowl.overs > 0 || topBowl.ballsInOver > 0)
    ? {
        playerName: topBowl.playerName,
        wickets: topBowl.wickets,
        runsConceded: topBowl.runsConceded,
        oversDisplay: `${topBowl.overs}.${topBowl.ballsInOver}`,
        economy: calculateEconomy(topBowl.runsConceded, topBowl.overs, topBowl.ballsInOver),
      }
    : null;

  const currentBatters = inn.battingStats
    .filter((b) => b.isAtCrease && !b.isOut)
    .map((b) => ({
      playerName: b.playerName,
      runs: b.runs,
      balls: b.balls,
      isOnStrike: b.isOnStrike,
    }));

  const currentPartnershipRuns = currentBatters.reduce((acc, b) => acc + b.runs, 0);

  let lastCompletedOver: GroundedMatchFacts['lastCompletedOver'] = null;
  if (inn.overs >= 1) {
    const overBalls = await prisma.ball.findMany({
      where: { inningsId: inn.id, overNumber: inn.overs },
      orderBy: { seq: 'asc' },
    });
    if (overBalls.length > 0) {
      const ballByBall = overBalls
        .map((b) => (b.isWicket ? 'W' : b.extraType === 'WIDE' ? 'Wd' : b.extraType === 'NO_BALL' ? `Nb+${b.runs}` : String(b.totalRuns)))
        .join(' ');
      lastCompletedOver = {
        overNumber: inn.overs,
        runs: overBalls.reduce((sum, b) => sum + b.totalRuns, 0),
        wickets: overBalls.filter((b) => b.isWicket).length,
        ballByBall,
      };
    }
  }

  return {
    matchTitle: match.title,
    tournament: match.tournament,
    venue: match.venue,
    inningsNumber: inn.inningsNumber,
    battingTeam: inn.battingTeam,
    bowlingTeam: inn.bowlingTeam,
    totalRuns: inn.totalRuns,
    wickets: inn.wickets,
    oversDisplay: `${inn.overs}.${inn.ballsInOver}`,
    legalDeliveriesBowled: inn.overs * 6 + inn.ballsInOver,
    runRate,
    target: inn.target,
    requiredRunRate,
    topScorer,
    highestStrikeRateBatter,
    topBowler,
    currentBatters,
    currentPartnershipRuns,
    lastCompletedOver,
  };
}

export function deterministicAnswerFromFacts(question: string, facts: GroundedMatchFacts): string {
  const q = question.toLowerCase();

  // Explicit guard against out-of-scope / hallucination-bait questions
  if (
    q.includes('weather') ||
    q.includes('rain') ||
    q.includes('ticket') ||
    q.includes('salary') ||
    q.includes('who will win') ||
    q.includes('predict the winner') ||
    q.includes('career') ||
    q.includes('icc ranking') ||
    q.includes('umpires') ||
    q.includes('umpire name') ||
    q.includes('spectator') ||
    q.includes('crowd') ||
    q.includes('attendance') ||
    q.includes('man of the match') ||
    q.includes('last week') ||
    q.includes('pitch')
  ) {
    return `That information is unavailable in the stored match database. I can only answer questions about the live match scorecard, overs, batters, bowlers, and run rates.`;
  }

  if (q.includes('strike rate')) {
    if (!facts.highestStrikeRateBatter) {
      return `No batter has faced a delivery yet in the current innings (${facts.battingTeam} ${facts.totalRuns}/${facts.wickets}).`;
    }
    return `Verified match stats: ${facts.highestStrikeRateBatter.playerName} has the highest strike rate at ${facts.highestStrikeRateBatter.strikeRate} (${facts.highestStrikeRateBatter.runs} runs off ${facts.highestStrikeRateBatter.balls} balls).`;
  }

  if (q.includes('legal deliver') || q.includes('legal ball') || q.includes('balls bowled')) {
    return `Verified match stats: ${facts.legalDeliveriesBowled} legal deliveries have been bowled in ${facts.battingTeam}'s innings (${facts.oversDisplay} overs).`;
  }

  if (q.includes('top scorer') || q.includes('highest') || q.includes('most runs')) {
    if (!facts.topScorer) {
      return `No batter has scored any runs yet in the current innings (${facts.battingTeam} ${facts.totalRuns}/${facts.wickets}).`;
    }
    return `Verified match stats: ${facts.topScorer.playerName} is the top scorer with ${facts.topScorer.runs} runs off ${facts.topScorer.balls} balls (${facts.topScorer.fours} fours, ${facts.topScorer.sixes} sixes, SR ${facts.topScorer.strikeRate}).`;
  }

  if (q.includes('wicket') && (q.includes('most') || q.includes('bowler') || q.includes('who'))) {
    if (!facts.topBowler) {
      return `No bowling figures have been recorded yet in this innings.`;
    }
    return `Verified match stats: ${facts.topBowler.playerName} leads the bowling with ${facts.topBowler.wickets} wicket(s) for ${facts.topBowler.runsConceded} runs in ${facts.topBowler.oversDisplay} overs (Econ ${facts.topBowler.economy}).`;
  }

  if (q.includes('how many wickets') || q.includes('wickets have fallen')) {
    return `Verified match stats: ${facts.wickets} wicket(s) have fallen in ${facts.battingTeam}'s innings (${facts.totalRuns}/${facts.wickets} in ${facts.oversDisplay} overs).`;
  }

  if (q.includes('run rate') || q.includes('rrr')) {
    const rrrNote = facts.requiredRunRate !== null ? ` Required run rate is ${facts.requiredRunRate} (Target: ${facts.target}).` : '';
    return `Verified match stats: ${facts.battingTeam}'s current run rate is ${facts.runRate} (${facts.totalRuns}/${facts.wickets} in ${facts.oversDisplay} overs).${rrrNote}`;
  }

  if (q.includes('last over') || q.includes('previous over')) {
    if (!facts.lastCompletedOver) {
      return `No over has been completed yet in the current innings (${facts.oversDisplay} overs bowled).`;
    }
    return `Verified match stats: Over ${facts.lastCompletedOver.overNumber} produced ${facts.lastCompletedOver.runs} run(s) and ${facts.lastCompletedOver.wickets} wicket(s) (${facts.lastCompletedOver.ballByBall}).`;
  }

  if (q.includes('partnership') || q.includes('crease') || q.includes('batting now')) {
    if (facts.currentBatters.length === 0) {
      return `No batters are currently listed at the crease.`;
    }
    const names = facts.currentBatters
      .map((b) => `${b.playerName} (${b.runs}* off ${b.balls})`)
      .join(' & ');
    return `Verified match stats: At the crease are ${names}, with a combined ${facts.currentPartnershipRuns} runs in their current innings totals.`;
  }

  if (q.includes('venue') || q.includes('where is') || q.includes('which stadium')) {
    return `Verified match stats: ${facts.matchTitle} (${facts.tournament}) is being played at ${facts.venue}.`;
  }

  if (q.includes('target')) {
    if (facts.target === null) {
      return `There is no target yet because this is the first innings (${facts.battingTeam} ${facts.totalRuns}/${facts.wickets}).`;
    }
    return `Verified match stats: ${facts.battingTeam} are chasing a target of ${facts.target} (currently ${facts.totalRuns}/${facts.wickets} in ${facts.oversDisplay} overs).`;
  }

  if (q.includes('score') || q.includes('status') || q.includes('match')) {
    const targetText = facts.target !== null ? ` chasing ${facts.target}` : '';
    return `Verified match stats: ${facts.battingTeam} are ${facts.totalRuns}/${facts.wickets} in ${facts.oversDisplay} overs (RR ${facts.runRate})${targetText} against ${facts.bowlingTeam} at ${facts.venue}.`;
  }

  return `That specific information is unavailable in the current match database. Currently, ${facts.battingTeam} are ${facts.totalRuns}/${facts.wickets} in ${facts.oversDisplay} overs (RR ${facts.runRate}).`;
}

export async function askTheMatch(matchId: string, question: string): Promise<{ answer: string; facts: GroundedMatchFacts | null }> {
  const facts = await gatherGroundedMatchFacts(matchId);
  if (!facts) {
    return {
      answer: 'Match data is currently unavailable in the database.',
      facts: null,
    };
  }

  if (activeProvider.isAvailable()) {
    const systemInstruction = `You are "Ask the Match", a cricket statistics assistant.
STRICT RULES:
1. Answer ONLY using the verified JSON facts provided below.
2. NEVER invent, estimate, or extrapolate any score, player stat, wicket, or record.
3. If the user's question cannot be answered from the provided JSON facts, explicitly reply that the information is unavailable in the stored match data.
4. Keep the answer concise (1-3 sentences) and clearly grounded in the verified facts.`;

    const prompt = `Verified Match Facts:\n${JSON.stringify(facts, null, 2)}\n\nFan Question: ${question}`;
    const aiAnswer = await activeProvider.generateText(prompt, systemInstruction);
    if (aiAnswer) {
      return { answer: aiAnswer, facts };
    }
  }

  return {
    answer: deterministicAnswerFromFacts(question, facts),
    facts,
  };
}

export interface InningsSummaryInput {
  inningsNumber: number;
  battingTeam: string;
  bowlingTeam: string;
  totalRuns: number;
  wickets: number;
  oversDisplay: string;
  runRate: number;
  target: number | null;
  topBatter: { playerName: string; runs: number; balls: number; fours: number; sixes: number } | null;
  topBowler: { playerName: string; wickets: number; runsConceded: number; oversDisplay: string } | null;
  boundariesCount: number;
}

export function buildDeterministicInningsSummary(input: InningsSummaryInput): {
  summaryText: string;
  highlights: [string, string, string];
} {
  const chaseNote =
    input.target !== null
      ? input.totalRuns >= input.target
        ? `chasing down the target of ${input.target}`
        : `finishing short of the ${input.target} target`
      : `setting a target of ${input.totalRuns + 1}`;

  const summaryText = `${input.battingTeam} posted ${input.totalRuns}/${input.wickets} in ${input.oversDisplay} overs (RR ${input.runRate}), ${chaseNote} against ${input.bowlingTeam}.`;

  const h1 = `${input.battingTeam} scored ${input.totalRuns}/${input.wickets} (${input.oversDisplay} ov, RR ${input.runRate}) with ${input.boundariesCount} total boundaries.`;
  const h2 = input.topBatter
    ? `Top batter: ${input.topBatter.playerName} with ${input.topBatter.runs} runs off ${input.topBatter.balls} balls (${input.topBatter.fours}x4, ${input.topBatter.sixes}x6).`
    : `Batting unit combined for ${input.totalRuns} runs across ${input.oversDisplay} overs.`;
  const h3 = input.topBowler
    ? `Standout bowler: ${input.topBowler.playerName} took ${input.topBowler.wickets} wicket(s) for ${input.topBowler.runsConceded} runs in ${input.topBowler.oversDisplay} overs.`
    : `${input.bowlingTeam} bowlers conceded ${input.totalRuns} runs in ${input.oversDisplay} overs.`;

  return {
    summaryText,
    highlights: [h1, h2, h3],
  };
}

export async function generateInningsSummary(inningsId: string): Promise<{
  matchId: string;
  inningsNumber: number;
  battingTeam: string;
  bowlingTeam: string;
  totalRuns: number;
  wickets: number;
  oversDisplay: string;
  summaryText: string;
  highlights: string[];
  source: 'GEMINI' | 'FALLBACK';
} | null> {
  const inn = await prisma.innings.findUnique({
    where: { id: inningsId },
    include: {
      battingStats: true,
      bowlingStats: true,
    },
  });

  if (!inn) return null;

  const oversDisplay = `${inn.overs}.${inn.ballsInOver}`;
  const runRate = calculateRunRate(inn.totalRuns, inn.overs, inn.ballsInOver);
  const boundariesCount = inn.battingStats.reduce((sum, b) => sum + b.fours + b.sixes, 0);

  const sortedBat = [...inn.battingStats].sort((a, b) => b.runs - a.runs || a.balls - b.balls);
  const topB = sortedBat[0];
  const topBatter = topB && topB.balls > 0
    ? {
        playerName: topB.playerName,
        runs: topB.runs,
        balls: topB.balls,
        fours: topB.fours,
        sixes: topB.sixes,
      }
    : null;

  const sortedBowl = [...inn.bowlingStats].sort(
    (a, b) => b.wickets - a.wickets || a.runsConceded - b.runsConceded
  );
  const topBw = sortedBowl[0];
  const topBowler = topBw && (topBw.overs > 0 || topBw.ballsInOver > 0)
    ? {
        playerName: topBw.playerName,
        wickets: topBw.wickets,
        runsConceded: topBw.runsConceded,
        oversDisplay: `${topBw.overs}.${topBw.ballsInOver}`,
      }
    : null;

  const input: InningsSummaryInput = {
    inningsNumber: inn.inningsNumber,
    battingTeam: inn.battingTeam,
    bowlingTeam: inn.bowlingTeam,
    totalRuns: inn.totalRuns,
    wickets: inn.wickets,
    oversDisplay,
    runRate,
    target: inn.target,
    topBatter,
    topBowler,
    boundariesCount,
  };

  const fallback = buildDeterministicInningsSummary(input);

  if (activeProvider.isAvailable()) {
    const prompt = `Summarize this completed cricket innings using ONLY the verified JSON below. Return strictly JSON: {"summaryText": "1-2 sentence summary", "highlights": ["highlight 1", "highlight 2", "highlight 3"]} with exactly 3 concise highlights.\nVerified Data:\n${JSON.stringify(input)}`;
    const aiRes = await activeProvider.generateText(
      prompt,
      'You are a cricket analyst. Never invent any numbers not in the verified JSON. Return valid JSON only.'
    );
    if (aiRes) {
      try {
        const match = aiRes.match(/\{[\s\S]*\}/);
        if (match) {
          const parsed = JSON.parse(match[0]) as { summaryText?: string; highlights?: string[] };
          if (
            typeof parsed.summaryText === 'string' &&
            Array.isArray(parsed.highlights) &&
            parsed.highlights.length === 3
          ) {
            return {
              matchId: inn.matchId,
              inningsNumber: inn.inningsNumber,
              battingTeam: inn.battingTeam,
              bowlingTeam: inn.bowlingTeam,
              totalRuns: inn.totalRuns,
              wickets: inn.wickets,
              oversDisplay,
              summaryText: parsed.summaryText,
              highlights: parsed.highlights.map((h) => String(h)),
              source: 'GEMINI',
            };
          }
        }
      } catch {
        // Fallback below
      }
    }
  }

  return {
    matchId: inn.matchId,
    inningsNumber: inn.inningsNumber,
    battingTeam: inn.battingTeam,
    bowlingTeam: inn.bowlingTeam,
    totalRuns: inn.totalRuns,
    wickets: inn.wickets,
    oversDisplay,
    summaryText: fallback.summaryText,
    highlights: fallback.highlights,
    source: 'FALLBACK',
  };
}
