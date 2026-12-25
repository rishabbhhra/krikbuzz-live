import {
  BallDTO,
  BallWsEvent,
  BattingStatDTO,
  BowlingStatDTO,
  ScoreSnapshotDTO,
  calculateEconomy,
  calculateRunRate,
  calculateStrikeRate,
} from '@krikbuzz/shared';
import { prisma } from '../lib/prisma.js';
import { pubSubBus } from '../lib/redis.js';
import { env } from '../config/env.js';
import { advanceOverCount, generateRealisticOutcome } from './cricketEngine.js';
import { wsHub } from './wsService.js';
import { generateBallCommentary, generateInningsSummary } from './aiService.js';
import { getLeaderboard, lockPredictionsForOver, scoreOverPredictions } from './predictionService.js';

const TEAM_A_LINEUP = [
  'Rohit Sharma',
  'Yashasvi Jaiswal',
  'Virat Kohli',
  'Suryakumar Yadav',
  'Rishabh Pant',
  'Hardik Pandya',
  'Ravindra Jadeja',
  'Axar Patel',
  'Kuldeep Yadav',
  'Jasprit Bumrah',
  'Arshdeep Singh',
];

const TEAM_B_LINEUP = [
  'Travis Head',
  'Mitchell Marsh',
  'Steve Smith',
  'Glenn Maxwell',
  'Marcus Stoinis',
  'Tim David',
  'Matthew Wade',
  'Pat Cummins',
  'Mitchell Starc',
  'Adam Zampa',
  'Josh Hazlewood',
];

class SimulatorService {
  private timer: NodeJS.Timeout | null = null;
  private running = false;
  private ticking = false;
  private lastTickAt: string | null = null;
  private totalSimulatedBalls = 0;

  isRunning(): boolean {
    return this.running;
  }

  getStatus() {
    return {
      running: this.running,
      intervalMs: env.simulatorIntervalMs,
      lastTickAt: this.lastTickAt,
      totalSimulatedBalls: this.totalSimulatedBalls,
    };
  }

  start(matchId = 'demo'): void {
    if (this.running) return;
    this.running = true;
    console.log(`[Simulator] Started for match "${matchId}" (interval: ${env.simulatorIntervalMs}ms)`);

    this.timer = setInterval(() => {
      void this.tick(matchId, false);
    }, env.simulatorIntervalMs);
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.running = false;
    console.log('[Simulator] Stopped.');
  }

  async ensureDemoMatch(): Promise<void> {
    const existing = await prisma.match.findUnique({ where: { id: 'demo' } });
    if (!existing) {
      await prisma.match.create({
        data: {
          id: 'demo',
          title: 'India vs Australia — T20 Showdown',
          tournament: 'Krikbuzz Champions Trophy 2026',
          venue: 'Wankhede Stadium, Mumbai',
          teamA: 'India',
          teamAShort: 'IND',
          teamB: 'Australia',
          teamBShort: 'AUS',
          status: 'LIVE',
          currentInnings: 1,
          maxOvers: 20,
          nextSeq: 1,
        },
      });
    }

    const inn1 = await prisma.innings.findUnique({
      where: { matchId_inningsNumber: { matchId: 'demo', inningsNumber: 1 } },
    });

    if (!inn1) {
      await this.createInningsWithLineups('demo', 1, 'India', 'Australia', null);
    }
  }

  private async createInningsWithLineups(
    matchId: string,
    inningsNumber: number,
    battingTeam: string,
    bowlingTeam: string,
    target: number | null
  ) {
    const battingLineup = battingTeam === 'India' ? TEAM_A_LINEUP : TEAM_B_LINEUP;
    const bowlingLineup = bowlingTeam === 'Australia' ? TEAM_B_LINEUP.slice(6) : TEAM_A_LINEUP.slice(6);

    const inn = await prisma.innings.create({
      data: {
        matchId,
        inningsNumber,
        battingTeam,
        bowlingTeam,
        target,
      },
    });

    await prisma.battingStats.createMany({
      data: battingLineup.map((playerName, idx) => ({
        inningsId: inn.id,
        playerName,
        battingOrder: idx + 1,
        isOnStrike: idx === 0,
        isAtCrease: idx === 0 || idx === 1,
      })),
    });

    await prisma.bowlingStats.createMany({
      data: bowlingLineup.map((playerName, idx) => ({
        inningsId: inn.id,
        playerName,
        isCurrentBowler: idx === 0,
      })),
    });

    return inn;
  }

  async tick(matchId = 'demo', forceManual = true): Promise<BallWsEvent | null> {
    if (this.ticking) return null;
    this.ticking = true;

    try {
      if (!forceManual) {
        const isLeader = await pubSubBus.acquireLeaderLock(
          `sim:lock:${matchId}`,
          Math.max(500, env.simulatorIntervalMs - 250)
        );
        if (!isLeader) return null;
      }

      if (matchId === 'demo') {
        await this.ensureDemoMatch();
      }

      const result = await this.simulateSingleBall(matchId);
      if (!result) return null;

      this.lastTickAt = new Date().toISOString();
      this.totalSimulatedBalls += 1;

      const { event, overCompleted, inningsCompleted, inningsId, inningsNumber, deliveryOverNumber } = result;

      // 1. Broadcast live ball immediately (never blocked by AI)
      await wsHub.publishBall(event);

      // 2. Lock predictions for this over & score if over completed
      void lockPredictionsForOver(matchId, inningsNumber, deliveryOverNumber).catch(() => {});

      if (overCompleted) {
        const scored = await scoreOverPredictions(matchId, inningsId, inningsNumber, deliveryOverNumber);
        if (scored) {
          const entries = await getLeaderboard(matchId);
          await wsHub.publishLeaderboard({
            type: 'leaderboard',
            matchId,
            entries,
          });
        }
      }

      // 3. Generate AI commentary asynchronously without blocking live delivery
      void generateBallCommentary(event.ball, event.score)
        .then(async ({ text, source }) => {
          const saved = await prisma.commentary.create({
            data: {
              ballId: event.ball.id,
              seq: event.seq,
              text,
              source,
            },
          });

          await wsHub.publishCommentary({
            type: 'commentary_update',
            seq: event.seq,
            matchId,
            ballId: event.ball.id,
            commentary: {
              id: saved.id,
              ballId: saved.ballId,
              seq: saved.seq,
              text: saved.text,
              source: saved.source,
              createdAt: saved.createdAt.toISOString(),
            },
          });
        })
        .catch((err) => {
          console.error('[Simulator] Async commentary error:', err);
        });

      // 4. Generate AI innings summary with 3 highlights when innings ends (non-blocking)
      if (inningsCompleted) {
        void generateInningsSummary(inningsId)
          .then(async (summary) => {
            if (!summary) return;
            const saved = await prisma.inningsSummary.upsert({
              where: {
                matchId_inningsNumber: {
                  matchId: summary.matchId,
                  inningsNumber: summary.inningsNumber,
                },
              },
              update: {
                battingTeam: summary.battingTeam,
                bowlingTeam: summary.bowlingTeam,
                totalRuns: summary.totalRuns,
                wickets: summary.wickets,
                oversDisplay: summary.oversDisplay,
                summaryText: summary.summaryText,
                highlights: summary.highlights,
                source: summary.source,
              },
              create: {
                matchId: summary.matchId,
                inningsNumber: summary.inningsNumber,
                battingTeam: summary.battingTeam,
                bowlingTeam: summary.bowlingTeam,
                totalRuns: summary.totalRuns,
                wickets: summary.wickets,
                oversDisplay: summary.oversDisplay,
                summaryText: summary.summaryText,
                highlights: summary.highlights,
                source: summary.source,
              },
            });

            await wsHub.publishInningsSummary({
              type: 'innings_summary',
              matchId,
              summary: {
                id: saved.id,
                matchId: saved.matchId,
                inningsNumber: saved.inningsNumber,
                battingTeam: saved.battingTeam,
                bowlingTeam: saved.bowlingTeam,
                totalRuns: saved.totalRuns,
                wickets: saved.wickets,
                oversDisplay: saved.oversDisplay,
                summaryText: saved.summaryText,
                highlights: saved.highlights,
                source: saved.source,
                createdAt: saved.createdAt.toISOString(),
              },
            });
          })
          .catch((err) => {
            console.error('[Simulator] Async innings summary error:', err);
          });
      }

      return event;
    } catch (err) {
      console.error('[Simulator] Tick error:', err);
      return null;
    } finally {
      this.ticking = false;
    }
  }

  private async simulateSingleBall(matchId: string): Promise<{
    event: BallWsEvent;
    overCompleted: boolean;
    inningsCompleted: boolean;
    inningsId: string;
    inningsNumber: number;
    deliveryOverNumber: number;
  } | null> {
    const match = await prisma.match.findUnique({
      where: { id: matchId },
      include: {
        innings: {
          orderBy: { inningsNumber: 'asc' },
        },
      },
    });

    if (!match) return null;

    let currentInnings = match.innings.find((i) => i.inningsNumber === match.currentInnings);

    // Handle innings transition or new match cycle if current innings is completed
    if (currentInnings && currentInnings.isCompleted) {
      if (match.currentInnings === 1) {
        const target = currentInnings.totalRuns + 1;
        await prisma.match.update({
          where: { id: matchId },
          data: { currentInnings: 2 },
        });
        const inn2 = await prisma.innings.findUnique({
          where: { matchId_inningsNumber: { matchId, inningsNumber: 2 } },
        });
        if (!inn2) {
          currentInnings = await this.createInningsWithLineups(
            matchId,
            2,
            match.teamB,
            match.teamA,
            target
          );
        } else {
          currentInnings = inn2;
        }
      } else {
        // Innings 2 completed: reset innings & summaries for continuous infinite simulation while preserving nextSeq
        await prisma.inningsSummary.deleteMany({ where: { matchId } });
        await prisma.innings.deleteMany({ where: { matchId } });
        await prisma.match.update({
          where: { id: matchId },
          data: { currentInnings: 1, status: 'LIVE' },
        });
        currentInnings = await this.createInningsWithLineups(
          matchId,
          1,
          match.teamA,
          match.teamB,
          null
        );
      }
    }

    if (!currentInnings) return null;

    const outcome = generateRealisticOutcome();
    const overAdvance = advanceOverCount(
      currentInnings.overs,
      currentInnings.ballsInOver,
      outcome.isLegal
    );

    const innId = currentInnings.id;
    const innNum = currentInnings.inningsNumber;

    const txResult = await prisma.$transaction(async (tx) => {
      const freshMatch = await tx.match.update({
        where: { id: matchId },
        data: { nextSeq: { increment: 1 } },
      });
      const seq = freshMatch.nextSeq - 1;

      const batters = await tx.battingStats.findMany({
        where: { inningsId: innId },
        orderBy: { battingOrder: 'asc' },
      });

      const bowlers = await tx.bowlingStats.findMany({
        where: { inningsId: innId },
        orderBy: { id: 'asc' },
      });

      let striker = batters.find((b) => b.isAtCrease && !b.isOut && b.isOnStrike)
        ?? batters.find((b) => b.isAtCrease && !b.isOut)
        ?? batters[0];

      let nonStriker = batters.find((b) => b.isAtCrease && !b.isOut && b.id !== striker.id)
        ?? batters.find((b) => !b.isOut && b.id !== striker.id)
        ?? batters[1];

      let currentBowler = bowlers.find((b) => b.isCurrentBowler) ?? bowlers[0];

      const totalBallRuns = outcome.runs + outcome.extras;
      const newTotalRuns = currentInnings!.totalRuns + totalBallRuns;
      const newWickets = currentInnings!.wickets + (outcome.isWicket ? 1 : 0);

      const inningsCompleted =
        newWickets >= 10 ||
        overAdvance.newOvers >= match.maxOvers ||
        (currentInnings!.target !== null && newTotalRuns >= currentInnings!.target);

      const updatedInnings = await tx.innings.update({
        where: { id: innId },
        data: {
          totalRuns: newTotalRuns,
          wickets: newWickets,
          overs: overAdvance.newOvers,
          ballsInOver: overAdvance.newBallsInOver,
          isCompleted: inningsCompleted,
        },
      });

      // Update striker stats (wides don't count as balls faced by batter)
      const countsAsBallFaced = outcome.extraType !== 'WIDE';
      await tx.battingStats.update({
        where: { id: striker.id },
        data: {
          runs: { increment: outcome.runs },
          balls: { increment: countsAsBallFaced ? 1 : 0 },
          fours: { increment: outcome.isFour ? 1 : 0 },
          sixes: { increment: outcome.isSix ? 1 : 0 },
          isOut: outcome.isWicket,
          dismissalText: outcome.isWicket ? `${outcome.wicketType} b ${currentBowler.playerName}` : null,
          isAtCrease: outcome.isWicket ? false : true,
          isOnStrike: outcome.isWicket ? false : striker.isOnStrike,
        },
      });

      // Handle wicket -> bring in next batter if wickets < 10
      if (outcome.isWicket && newWickets < 10) {
        const nextBatter = batters.find((b) => !b.isOut && !b.isAtCrease && b.id !== striker.id && b.id !== nonStriker?.id);
        if (nextBatter) {
          await tx.battingStats.update({
            where: { id: nextBatter.id },
            data: {
              isAtCrease: true,
              isOnStrike: !overAdvance.overCompleted,
            },
          });
          if (overAdvance.overCompleted && nonStriker) {
            await tx.battingStats.update({
              where: { id: nonStriker.id },
              data: { isOnStrike: true },
            });
          }
        }
      } else if (!outcome.isWicket) {
        // Rotate strike on odd bat runs XOR over completion
        const oddBatRuns = outcome.runs % 2 === 1;
        const shouldSwapStrike = oddBatRuns !== overAdvance.overCompleted;
        if (shouldSwapStrike && nonStriker) {
          await tx.battingStats.update({
            where: { id: striker.id },
            data: { isOnStrike: false },
          });
          await tx.battingStats.update({
            where: { id: nonStriker.id },
            data: { isOnStrike: true },
          });
        }
      }

      // Update bowler stats (including maiden over check on over completion)
      let isMaidenOver = false;
      if (overAdvance.overCompleted && totalBallRuns === 0) {
        const priorBallsInOver = await tx.ball.findMany({
          where: { inningsId: innId, overNumber: overAdvance.deliveryOverNumber },
          select: { totalRuns: true },
        });
        isMaidenOver = priorBallsInOver.every((b) => b.totalRuns === 0);
      }

      const bowlerNewBalls = outcome.isLegal
        ? currentBowler.ballsInOver + 1 >= 6
          ? 0
          : currentBowler.ballsInOver + 1
        : currentBowler.ballsInOver;
      const bowlerNewOvers =
        outcome.isLegal && currentBowler.ballsInOver + 1 >= 6
          ? currentBowler.overs + 1
          : currentBowler.overs;

      await tx.bowlingStats.update({
        where: { id: currentBowler.id },
        data: {
          overs: bowlerNewOvers,
          ballsInOver: bowlerNewBalls,
          maidens: { increment: isMaidenOver ? 1 : 0 },
          runsConceded: { increment: totalBallRuns },
          wickets: { increment: outcome.isWicket ? 1 : 0 },
          isCurrentBowler: !overAdvance.overCompleted,
        },
      });

      if (overAdvance.overCompleted && bowlers.length > 1) {
        const currentIdx = bowlers.findIndex((b) => b.id === currentBowler.id);
        const nextBowler = bowlers[(currentIdx + 1) % bowlers.length];
        await tx.bowlingStats.update({
          where: { id: nextBowler.id },
          data: { isCurrentBowler: true },
        });
      }

      const createdBall = await tx.ball.create({
        data: {
          matchId,
          inningsId: innId,
          inningsNumber: innNum,
          seq,
          overNumber: overAdvance.deliveryOverNumber,
          ballNumber: overAdvance.deliveryBallNumber,
          runs: outcome.runs,
          extras: outcome.extras,
          totalRuns: totalBallRuns,
          extraType: outcome.extraType,
          isWicket: outcome.isWicket,
          wicketType: outcome.wicketType,
          dismissedBatter: outcome.isWicket ? striker.playerName : null,
          isLegal: outcome.isLegal,
          isFour: outcome.isFour,
          isSix: outcome.isSix,
          batterName: striker.playerName,
          nonStrikerName: nonStriker?.playerName ?? striker.playerName,
          bowlerName: currentBowler.playerName,
        },
      });

      const updatedBatters = await tx.battingStats.findMany({
        where: { inningsId: innId },
        orderBy: { battingOrder: 'asc' },
      });

      const updatedBowlers = await tx.bowlingStats.findMany({
        where: { inningsId: innId },
        orderBy: { id: 'asc' },
      });

      return {
        seq,
        createdBall,
        updatedInnings,
        inningsCompleted,
        updatedBatters,
        updatedBowlers,
      };
    });

    const ballDto: BallDTO = {
      id: txResult.createdBall.id,
      seq: txResult.seq,
      matchId,
      inningsNumber: innNum,
      overNumber: txResult.createdBall.overNumber,
      ballNumber: txResult.createdBall.ballNumber,
      runs: txResult.createdBall.runs,
      extras: txResult.createdBall.extras,
      totalRuns: txResult.createdBall.totalRuns,
      extraType: txResult.createdBall.extraType,
      isWicket: txResult.createdBall.isWicket,
      wicketType: txResult.createdBall.wicketType,
      dismissedBatter: txResult.createdBall.dismissedBatter,
      isLegal: txResult.createdBall.isLegal,
      isFour: txResult.createdBall.isFour,
      isSix: txResult.createdBall.isSix,
      batterName: txResult.createdBall.batterName,
      nonStrikerName: txResult.createdBall.nonStrikerName,
      bowlerName: txResult.createdBall.bowlerName,
      createdAt: txResult.createdBall.createdAt.toISOString(),
    };

    const inn = txResult.updatedInnings;
    const runRate = calculateRunRate(inn.totalRuns, inn.overs, inn.ballsInOver);
    let requiredRunRate: number | null = null;
    if (inn.target !== null) {
      const remRuns = Math.max(0, inn.target - inn.totalRuns);
      const remBalls = match.maxOvers * 6 - (inn.overs * 6 + inn.ballsInOver);
      requiredRunRate = remBalls > 0 ? Number(((remRuns / remBalls) * 6).toFixed(2)) : null;
    }

    const scoreDto: ScoreSnapshotDTO = {
      matchId,
      inningsNumber: inn.inningsNumber,
      battingTeam: inn.battingTeam,
      bowlingTeam: inn.bowlingTeam,
      totalRuns: inn.totalRuns,
      wickets: inn.wickets,
      overs: inn.overs,
      ballsInOver: inn.ballsInOver,
      oversDisplay: `${inn.overs}.${inn.ballsInOver}`,
      runRate,
      requiredRunRate,
      target: inn.target,
      maxOvers: match.maxOvers,
      status: match.status,
    };

    const battingStats: BattingStatDTO[] = txResult.updatedBatters.map((b) => ({
      id: b.id,
      playerName: b.playerName,
      battingOrder: b.battingOrder,
      runs: b.runs,
      balls: b.balls,
      fours: b.fours,
      sixes: b.sixes,
      strikeRate: calculateStrikeRate(b.runs, b.balls),
      isOut: b.isOut,
      dismissalText: b.dismissalText,
      isOnStrike: b.isOnStrike,
      isAtCrease: b.isAtCrease,
    }));

    const bowlingStats: BowlingStatDTO[] = txResult.updatedBowlers.map((b) => ({
      id: b.id,
      playerName: b.playerName,
      overs: b.overs,
      ballsInOver: b.ballsInOver,
      maidens: b.maidens,
      runsConceded: b.runsConceded,
      wickets: b.wickets,
      economy: calculateEconomy(b.runsConceded, b.overs, b.ballsInOver),
      isCurrentBowler: b.isCurrentBowler,
    }));

    const event: BallWsEvent = {
      type: 'ball',
      seq: txResult.seq,
      matchId,
      ball: ballDto,
      score: scoreDto,
      commentary: null,
      battingStats,
      bowlingStats,
    };

    return {
      event,
      overCompleted: overAdvance.overCompleted,
      inningsCompleted: txResult.inningsCompleted,
      inningsId: innId,
      inningsNumber: innNum,
      deliveryOverNumber: overAdvance.deliveryOverNumber,
    };
  }
}

export const simulatorService = new SimulatorService();
