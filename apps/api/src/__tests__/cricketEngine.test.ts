import { describe, expect, it } from 'vitest';
import {
  calculateEconomy,
  calculatePredictionPoints,
  calculateRunRate,
  calculateStrikeRate,
  getBucketForRuns,
} from '@krikbuzz/shared';
import { advanceOverCount, generateRealisticOutcome } from '../services/cricketEngine.js';
import {
  deterministicAnswerFromFacts,
  deterministicCommentary,
  deterministicModerateMessage,
  GroundedMatchFacts,
} from '../services/aiService.js';

describe('Cricket Engine & Scoring Rules', () => {
  it('increments legal balls and completes over on 6th legal delivery', () => {
    const b1 = advanceOverCount(0, 0, true);
    expect(b1).toEqual({
      newOvers: 0,
      newBallsInOver: 1,
      overCompleted: false,
      deliveryOverNumber: 1,
      deliveryBallNumber: 1,
    });

    const b6 = advanceOverCount(0, 5, true);
    expect(b6).toEqual({
      newOvers: 1,
      newBallsInOver: 0,
      overCompleted: true,
      deliveryOverNumber: 1,
      deliveryBallNumber: 6,
    });
  });

  it('does NOT increment legal ball count on wide or no-ball', () => {
    const wide = advanceOverCount(2, 3, false);
    expect(wide.newOvers).toBe(2);
    expect(wide.newBallsInOver).toBe(3);
    expect(wide.overCompleted).toBe(false);
  });

  it('generates realistic outcomes across probability bands', () => {
    expect(generateRealisticOutcome(() => 0.01).extraType).toBe('WIDE');
    expect(generateRealisticOutcome(() => 0.05).extraType).toBe('NO_BALL');
    expect(generateRealisticOutcome(() => 0.08).isWicket).toBe(true);
    expect(generateRealisticOutcome(() => 0.2).runs).toBe(0);
    expect(generateRealisticOutcome(() => 0.6).runs).toBe(1);
    expect(generateRealisticOutcome(() => 0.92).isFour).toBe(true);
    expect(generateRealisticOutcome(() => 0.99).isSix).toBe(true);
  });

  it('calculates run rate, strike rate, and economy accurately', () => {
    expect(calculateRunRate(60, 6, 0)).toBe(10);
    expect(calculateStrikeRate(45, 30)).toBe(150);
    expect(calculateEconomy(24, 3, 0)).toBe(8);
  });
});

describe('Prediction Scoring Logic', () => {
  it('maps runs to correct buckets', () => {
    expect(getBucketForRuns(0)).toBe('0-5');
    expect(getBucketForRuns(5)).toBe('0-5');
    expect(getBucketForRuns(6)).toBe('6-10');
    expect(getBucketForRuns(10)).toBe('6-10');
    expect(getBucketForRuns(11)).toBe('11+');
  });

  it('awards 10 points for exact, 3 for adjacent, and 0 otherwise', () => {
    expect(calculatePredictionPoints('0-5', 4)).toEqual({ actualBucket: '0-5', points: 10 });
    expect(calculatePredictionPoints('0-5', 8)).toEqual({ actualBucket: '6-10', points: 3 });
    expect(calculatePredictionPoints('0-5', 14)).toEqual({ actualBucket: '11+', points: 0 });
    expect(calculatePredictionPoints('6-10', 12)).toEqual({ actualBucket: '11+', points: 3 });
  });
});

describe('AI Fallbacks & Guardrails', () => {
  it('generates deterministic ball commentary', () => {
    const text = deterministicCommentary(
      {
        id: 'b1',
        seq: 1,
        matchId: 'demo',
        inningsNumber: 1,
        overNumber: 1,
        ballNumber: 1,
        runs: 6,
        extras: 0,
        totalRuns: 6,
        extraType: 'NONE',
        isWicket: false,
        wicketType: null,
        dismissedBatter: null,
        isLegal: true,
        isFour: false,
        isSix: true,
        batterName: 'Virat Kohli',
        nonStrikerName: 'Rohit Sharma',
        bowlerName: 'Pat Cummins',
        createdAt: new Date().toISOString(),
      },
      {
        matchId: 'demo',
        inningsNumber: 1,
        battingTeam: 'India',
        bowlingTeam: 'Australia',
        totalRuns: 6,
        wickets: 0,
        overs: 0,
        ballsInOver: 1,
        oversDisplay: '0.1',
        runRate: 36,
        requiredRunRate: null,
        target: null,
        maxOvers: 20,
        status: 'LIVE',
      }
    );
    expect(text).toContain('SIX');
    expect(text).toContain('Virat Kohli');
  });

  it('moderates abusive content while allowing normal cricket banter', () => {
    expect(deterministicModerateMessage('What a fantastic six by Kohli!').allowed).toBe(true);
    expect(deterministicModerateMessage('That umpire decision was terrible!').allowed).toBe(true);
    expect(deterministicModerateMessage('I will kill you after the match').allowed).toBe(false);
  });

  it('grounds Ask the Match answers strictly in verified facts', () => {
    const facts: GroundedMatchFacts = {
      matchTitle: 'India vs Australia',
      tournament: 'Champions Trophy',
      venue: 'Wankhede',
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
      highestStrikeRateBatter: { playerName: 'Virat Kohli', runs: 42, balls: 25, strikeRate: 168 },
      topBowler: { playerName: 'Mitchell Starc', wickets: 2, runsConceded: 21, oversDisplay: '2.3', economy: 8.4 },
      currentBatters: [{ playerName: 'Virat Kohli', runs: 42, balls: 25, isOnStrike: true }],
      currentPartnershipRuns: 42,
      lastCompletedOver: { overNumber: 9, runs: 11, wickets: 0, ballByBall: '4 0 1 0 6 0' },
    };

    expect(deterministicAnswerFromFacts('Who is the top scorer?', facts)).toContain('Virat Kohli');
    expect(deterministicAnswerFromFacts('How many wickets have fallen?', facts)).toContain('2 wicket(s)');
    expect(deterministicAnswerFromFacts('How many runs did the last over produce?', facts)).toContain('11 run(s)');
    expect(deterministicAnswerFromFacts('What is the weather forecast tomorrow?', facts)).toContain('unavailable');
  });
});
