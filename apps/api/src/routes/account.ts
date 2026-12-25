import { Router } from 'express';
import bcrypt from 'bcryptjs';
import {
  AccountAchievementDTO,
  AccountPredictionDTO,
  AccountSummaryDTO,
  PredictionBucket,
  changePasswordSchema,
  updatePreferencesSchema,
  updateProfileSchema,
} from '@krikbuzz/shared';
import { prisma } from '../lib/prisma.js';
import { AuthenticatedRequest, requireAuth } from '../middleware/auth.js';
import { AppError } from '../middleware/error.js';
import { toUserDto } from './auth.js';

export const accountRouter = Router();

accountRouter.use(requireAuth);

accountRouter.get('/summary', async (req: AuthenticatedRequest, res, next) => {
  try {
    const userId = req.user!.id;

    const [user, predictions, leaderboardEntries, demoBoard, chatMessagesCount] = await Promise.all([
      prisma.user.findUnique({ where: { id: userId } }),
      prisma.prediction.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 50,
        include: {
          match: {
            select: {
              id: true,
              title: true,
              teamAShort: true,
              teamBShort: true,
            },
          },
        },
      }),
      prisma.leaderboardEntry.findMany({
        where: { userId },
      }),
      prisma.leaderboardEntry.findMany({
        where: { matchId: 'demo' },
        orderBy: [
          { totalPoints: 'desc' },
          { correctPredictions: 'desc' },
          { totalPredictions: 'asc' },
          { updatedAt: 'asc' },
        ],
        select: { userId: true },
      }),
      prisma.chatMessage.count({ where: { userId } }),
    ]);

    if (!user) {
      throw new AppError(404, 'User not found', 'USER_NOT_FOUND');
    }

    const totalPoints = leaderboardEntries.reduce((sum, entry) => sum + entry.totalPoints, 0);
    const totalPredictions = predictions.length;
    const scoredPredictions = predictions.filter((p) => p.status === 'SCORED').length;
    const exactPredictions = predictions.filter((p) => p.pointsAwarded === 10).length;
    const closePredictions = predictions.filter((p) => p.pointsAwarded === 3).length;
    const accuracy =
      scoredPredictions > 0 ? Math.round((exactPredictions / scoredPredictions) * 100) : 0;

    const rankIndex = demoBoard.findIndex((entry) => entry.userId === userId);
    const currentRank = rankIndex >= 0 ? rankIndex + 1 : null;
    const totalRankedUsers = demoBoard.length;

    const predictionDtos: AccountPredictionDTO[] = predictions.map((p) => ({
      id: p.id,
      matchId: p.matchId,
      userId: p.userId,
      innings: p.innings,
      over: p.over,
      bucket: p.bucket as PredictionBucket,
      status: p.status,
      actualRuns: p.actualRuns,
      actualBucket: (p.actualBucket as PredictionBucket | null) ?? null,
      pointsAwarded: p.pointsAwarded,
      createdAt: p.createdAt.toISOString(),
      matchTitle: p.match.title,
      teamAShort: p.match.teamAShort,
      teamBShort: p.match.teamBShort,
    }));

    const achievements: AccountAchievementDTO[] = [
      {
        id: 'first-call',
        title: 'First Over Call',
        description: 'Submit your first over-runs prediction in a live match.',
        unlocked: totalPredictions >= 1,
        progressLabel: `${Math.min(totalPredictions, 1)} / 1 submitted`,
      },
      {
        id: 'bullseye',
        title: 'Bullseye Analyst',
        description: 'Score 10 points by predicting the exact runs bucket.',
        unlocked: exactPredictions >= 1,
        progressLabel: `${Math.min(exactPredictions, 1)} / 1 exact`,
      },
      {
        id: 'hat-trick',
        title: 'Hat-Trick Forecaster',
        description: 'Land 3 or more exact over-runs predictions.',
        unlocked: exactPredictions >= 3,
        progressLabel: `${Math.min(exactPredictions, 3)} / 3 exact`,
      },
      {
        id: 'century',
        title: 'Century Club',
        description: 'Accumulate 100 or more prediction points.',
        unlocked: totalPoints >= 100,
        progressLabel: `${Math.min(totalPoints, 100)} / 100 pts`,
      },
      {
        id: 'podium',
        title: 'Top 3 Contender',
        description: 'Hold a Top 3 position on the Demo Match leaderboard.',
        unlocked: currentRank !== null && currentRank <= 3,
        progressLabel: currentRank ? `Current rank #${currentRank}` : 'Not ranked yet',
      },
      {
        id: 'stadium-voice',
        title: 'Stadium Voice',
        description: 'Join the live fan chat during a match.',
        unlocked: chatMessagesCount >= 1,
        progressLabel: `${chatMessagesCount} message${chatMessagesCount === 1 ? '' : 's'} sent`,
      },
    ];

    const summary: AccountSummaryDTO = {
      user: toUserDto(user),
      stats: {
        totalPoints,
        totalPredictions,
        scoredPredictions,
        exactPredictions,
        closePredictions,
        accuracy,
        currentRank,
        totalRankedUsers,
        chatMessagesCount,
      },
      predictions: predictionDtos,
      achievements,
    };

    res.json(summary);
  } catch (err) {
    next(err);
  }
});

accountRouter.patch('/profile', async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = updateProfileSchema.parse(req.body);
    const userId = req.user!.id;

    const normalizedUsername =
      parsed.username && parsed.username.trim().length > 0
        ? parsed.username.trim().toLowerCase()
        : null;

    if (normalizedUsername) {
      const existing = await prisma.user.findFirst({
        where: {
          username: normalizedUsername,
          NOT: { id: userId },
        },
      });
      if (existing) {
        throw new AppError(409, 'This username is already taken', 'USERNAME_EXISTS');
      }
    }

    const normalizedAvatar =
      parsed.avatarUrl && parsed.avatarUrl.trim().length > 0 ? parsed.avatarUrl.trim() : null;

    const updated = await prisma.user.update({
      where: { id: userId },
      data: {
        name: parsed.name.trim(),
        username: normalizedUsername,
        avatarUrl: normalizedAvatar,
      },
    });

    res.json({ user: toUserDto(updated) });
  } catch (err) {
    next(err);
  }
});

accountRouter.patch('/preferences', async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = updatePreferencesSchema.parse(req.body);
    const updated = await prisma.user.update({
      where: { id: req.user!.id },
      data: {
        notifyOverLocks: parsed.notifyOverLocks,
        notifyInningsSummary: parsed.notifyInningsSummary,
        notifyRankChanges: parsed.notifyRankChanges,
      },
    });

    res.json({ user: toUserDto(updated) });
  } catch (err) {
    next(err);
  }
});

accountRouter.post('/password', async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = changePasswordSchema.parse(req.body);
    const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
    if (!user) {
      throw new AppError(404, 'User not found', 'USER_NOT_FOUND');
    }

    const valid = await bcrypt.compare(parsed.currentPassword, user.passwordHash);
    if (!valid) {
      throw new AppError(400, 'Current password is incorrect', 'INVALID_PASSWORD');
    }

    const passwordHash = await bcrypt.hash(parsed.newPassword, 10);
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash },
    });

    res.json({ message: 'Password updated successfully' });
  } catch (err) {
    next(err);
  }
});
