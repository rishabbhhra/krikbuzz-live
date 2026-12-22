import {
  LeaderboardEntryDTO,
  PredictionBucket,
  calculatePredictionPoints,
} from '@krikbuzz/shared';
import { prisma } from '../lib/prisma.js';
import { AppError } from '../middleware/error.js';

export async function submitPrediction(params: {
  userId: string;
  matchId: string;
  innings: number;
  over: number;
  bucket: PredictionBucket;
}) {
  const { userId, matchId, innings, over, bucket } = params;

  const match = await prisma.match.findUnique({
    where: { id: matchId },
    include: {
      innings: {
        where: { inningsNumber: innings },
      },
    },
  });

  if (!match) {
    throw new AppError(404, 'Match not found', 'MATCH_NOT_FOUND');
  }

  if (innings !== match.currentInnings) {
    throw new AppError(400, `Innings ${innings} is not currently active`, 'INVALID_INNINGS');
  }

  if (over > match.maxOvers) {
    throw new AppError(400, `Over cannot exceed ${match.maxOvers}`, 'INVALID_OVER');
  }

  const activeInnings = match.innings[0];
  if (!activeInnings || activeInnings.isCompleted) {
    throw new AppError(400, 'Current innings is already completed', 'INNINGS_COMPLETED');
  }

  if (over <= activeInnings.overs) {
    throw new AppError(400, `Over ${over} has already been completed`, 'OVER_LOCKED');
  }

  if (over === activeInnings.overs + 1) {
    const ballsInTargetOver = await prisma.ball.count({
      where: { inningsId: activeInnings.id, overNumber: over },
    });
    if (activeInnings.ballsInOver > 0 || ballsInTargetOver > 0) {
      throw new AppError(400, `Over ${over} has already started and predictions are locked`, 'OVER_LOCKED');
    }
  }

  const existing = await prisma.prediction.findUnique({
    where: {
      userId_matchId_innings_over: {
        userId,
        matchId,
        innings,
        over,
      },
    },
  });

  if (existing) {
    throw new AppError(409, 'You have already submitted a prediction for this over', 'DUPLICATE_PREDICTION');
  }

  try {
    const created = await prisma.prediction.create({
      data: {
        userId,
        matchId,
        innings,
        over,
        bucket,
        status: 'PENDING',
      },
    });

    return created;
  } catch (err: unknown) {
    if (typeof err === 'object' && err !== null && 'code' in err && (err as { code?: string }).code === 'P2002') {
      throw new AppError(409, 'You have already submitted a prediction for this over', 'DUPLICATE_PREDICTION');
    }
    throw err;
  }
}

export async function lockPredictionsForOver(matchId: string, innings: number, over: number): Promise<void> {
  await prisma.prediction.updateMany({
    where: {
      matchId,
      innings,
      over,
      status: 'PENDING',
    },
    data: {
      status: 'LOCKED',
    },
  });
}

export async function scoreOverPredictions(
  matchId: string,
  inningsId: string,
  inningsNumber: number,
  overNumber: number
): Promise<boolean> {
  const predictions = await prisma.prediction.findMany({
    where: {
      matchId,
      innings: inningsNumber,
      over: overNumber,
      status: { in: ['PENDING', 'LOCKED'] },
    },
  });

  if (predictions.length === 0) return false;

  const overBalls = await prisma.ball.findMany({
    where: { inningsId, overNumber },
  });

  const actualRuns = overBalls.reduce((sum, b) => sum + b.totalRuns, 0);

  await prisma.$transaction(async (tx) => {
    for (const pred of predictions) {
      const { actualBucket, points } = calculatePredictionPoints(
        pred.bucket as PredictionBucket,
        actualRuns
      );

      await tx.prediction.update({
        where: { id: pred.id },
        data: {
          status: 'SCORED',
          actualRuns,
          actualBucket,
          pointsAwarded: points,
        },
      });

      const isCorrect = points === 10 ? 1 : 0;

      await tx.leaderboardEntry.upsert({
        where: {
          matchId_userId: {
            matchId,
            userId: pred.userId,
          },
        },
        update: {
          totalPoints: { increment: points },
          correctPredictions: { increment: isCorrect },
          totalPredictions: { increment: 1 },
        },
        create: {
          matchId,
          userId: pred.userId,
          totalPoints: points,
          correctPredictions: isCorrect,
          totalPredictions: 1,
        },
      });
    }
  });

  return true;
}

export async function getLeaderboard(matchId: string): Promise<LeaderboardEntryDTO[]> {
  const entries = await prisma.leaderboardEntry.findMany({
    where: { matchId },
    include: {
      user: { select: { id: true, name: true } },
    },
    orderBy: [
      { totalPoints: 'desc' },
      { correctPredictions: 'desc' },
      { totalPredictions: 'asc' },
      { user: { name: 'asc' } },
    ],
  });

  return entries.map((entry, idx) => ({
    rank: idx + 1,
    userId: entry.userId,
    userName: entry.user.name,
    totalPoints: entry.totalPoints,
    correctPredictions: entry.correctPredictions,
    totalPredictions: entry.totalPredictions,
    accuracy:
      entry.totalPredictions > 0
        ? Math.round((entry.correctPredictions / entry.totalPredictions) * 100)
        : 0,
  }));
}
