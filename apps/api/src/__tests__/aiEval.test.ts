import { describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';
import {
  AIProvider,
  buildDeterministicInningsSummary,
  deterministicAnswerFromFacts,
  generateBallCommentary,
  GroundedMatchFacts,
  moderateChatMessage,
  setAIProvider,
} from '../services/aiService.js';

interface EvalCase {
  id: number;
  category: string;
  question: string;
  expectedMustContain: string[];
}

const sampleFacts: GroundedMatchFacts = {
  matchTitle: 'India vs Australia — T20 Showdown',
  tournament: 'Krikbuzz Champions Trophy 2026',
  venue: 'Wankhede Stadium, Mumbai',
  inningsNumber: 1,
  battingTeam: 'India',
  bowlingTeam: 'Australia',
  totalRuns: 85,
  wickets: 2,
  oversDisplay: '9.3',
  legalDeliveriesBowled: 57,
  runRate: 8.95,
  target: null,
  requiredRunRate: null,
  topScorer: { playerName: 'Virat Kohli', runs: 42, balls: 25, fours: 5, sixes: 1, strikeRate: 168 },
  highestStrikeRateBatter: { playerName: 'Suryakumar Yadav', runs: 24, balls: 12, strikeRate: 200 },
  topBowler: { playerName: 'Mitchell Starc', wickets: 2, runsConceded: 21, oversDisplay: '2.3', economy: 8.4 },
  currentBatters: [
    { playerName: 'Virat Kohli', runs: 42, balls: 25, isOnStrike: true },
    { playerName: 'Suryakumar Yadav', runs: 24, balls: 12, isOnStrike: false },
  ],
  currentPartnershipRuns: 66,
  lastCompletedOver: { overNumber: 9, runs: 11, wickets: 0, ballByBall: '4 0 1 W 6 0' },
};

describe('AI Evaluation Suite (30-Question Grounding & Refusal)', () => {
  const datasetPath = path.resolve(process.cwd(), '../../docs/AI_EVAL_DATASET.json');
  const dataset = JSON.parse(fs.readFileSync(datasetPath, 'utf-8')) as EvalCase[];

  it('contains at least 30 evaluation cases', () => {
    expect(dataset.length).toBeGreaterThanOrEqual(30);
  });

  it.each(dataset)('Q#$id [$category]: "$question"', (tc) => {
    const answer = deterministicAnswerFromFacts(tc.question, sampleFacts);
    for (const token of tc.expectedMustContain) {
      expect(answer.toLowerCase()).toContain(token.toLowerCase());
    }
  });
});

describe('AI Moderation & Fallback Resilience', () => {
  it('allows normal cricket banter and avoids false positives', async () => {
    const banter = [
      'What a massive six by Kohli!',
      'This bowling attack is killing it today!',
      'Oh no, terrible shot selection there',
      'Come on India, chase this down!',
    ];
    for (const msg of banter) {
      const res = await moderateChatMessage(msg);
      expect(res.allowed).toBe(true);
    }
  });

  it('blocks abusive, hateful, and threatening messages', async () => {
    const harmful = [
      'I will kill you after this game',
      'You are a motherfucker',
      'Shut up you faggot',
    ];
    for (const msg of harmful) {
      const res = await moderateChatMessage(msg);
      expect(res.allowed).toBe(false);
    }
  });

  it('falls back gracefully when AI provider times out or throws', async () => {
    const failingProvider: AIProvider = {
      name: 'failing-mock',
      isAvailable: () => true,
      generateText: async () => null,
    };
    setAIProvider(failingProvider);

    const mod = await moderateChatMessage('Great boundary!');
    expect(mod.allowed).toBe(true);

    const comm = await generateBallCommentary(
      {
        id: 'b1',
        seq: 1,
        matchId: 'demo',
        inningsNumber: 1,
        overNumber: 1,
        ballNumber: 1,
        runs: 4,
        extras: 0,
        totalRuns: 4,
        extraType: 'NONE',
        isWicket: false,
        wicketType: null,
        dismissedBatter: null,
        isLegal: true,
        isFour: true,
        isSix: false,
        batterName: 'Rohit Sharma',
        nonStrikerName: 'Yashasvi Jaiswal',
        bowlerName: 'Pat Cummins',
        createdAt: new Date().toISOString(),
      },
      {
        matchId: 'demo',
        inningsNumber: 1,
        battingTeam: 'India',
        bowlingTeam: 'Australia',
        totalRuns: 4,
        wickets: 0,
        overs: 0,
        ballsInOver: 1,
        oversDisplay: '0.1',
        runRate: 24,
        requiredRunRate: null,
        target: null,
        maxOvers: 20,
        status: 'LIVE',
      }
    );
    expect(comm.source).toBe('FALLBACK');
    expect(comm.text).toContain('FOUR');
  });

  it('builds a grounded AI innings summary with 3 highlights (G2)', () => {
    const res = buildDeterministicInningsSummary({
      inningsNumber: 1,
      battingTeam: 'India',
      bowlingTeam: 'Australia',
      totalRuns: 184,
      wickets: 5,
      oversDisplay: '20.0',
      runRate: 9.2,
      target: null,
      topBatter: { playerName: 'Virat Kohli', runs: 72, balls: 44, fours: 7, sixes: 3 },
      topBowler: { playerName: 'Mitchell Starc', wickets: 3, runsConceded: 32, oversDisplay: '4.0' },
      boundariesCount: 22,
    });

    expect(res.summaryText).toContain('184/5');
    expect(res.highlights).toHaveLength(3);
    expect(res.highlights[0]).toContain('22 total boundaries');
    expect(res.highlights[1]).toContain('Virat Kohli');
    expect(res.highlights[2]).toContain('Mitchell Starc');
  });
});
