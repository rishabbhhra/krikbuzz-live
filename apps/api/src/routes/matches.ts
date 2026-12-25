import { Router } from 'express';
import {
  askMatchSchema,
  calculateEconomy,
  calculateRunRate,
  calculateStrikeRate,
  chatSchema,
  predictionSchema,
} from '@krikbuzz/shared';
import { prisma } from '../lib/prisma.js';
import { pubSubBus } from '../lib/redis.js';
import { AuthenticatedRequest, requireAdmin, requireAuth } from '../middleware/auth.js';
import { AppError } from '../middleware/error.js';
import { askTheMatch, moderateChatMessage } from '../services/aiService.js';
import { getLeaderboard, submitPrediction } from '../services/predictionService.js';
import { simulatorService } from '../services/simulatorService.js';
import { wsHub } from '../services/wsService.js';

export const matchesRouter = Router();

function getParamId(req: { params: Record<string, string | string[] | undefined> }): string {
  const val = req.params.id;
  return Array.isArray(val) ? val[0] : (val ?? '');
}

matchesRouter.get('/', async (_req, res, next) => {
  try {
    const matches = await prisma.match.findMany({
      include: {
        innings: {
          orderBy: { inningsNumber: 'desc' },
          take: 1,
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const formatted = matches.map((m) => {
      const inn = m.innings[0];
      const runRate = inn ? calculateRunRate(inn.totalRuns, inn.overs, inn.ballsInOver) : 0;
      let requiredRunRate: number | null = null;
      if (inn && inn.target !== null) {
        const remRuns = Math.max(0, inn.target - inn.totalRuns);
        const remBalls = m.maxOvers * 6 - (inn.overs * 6 + inn.ballsInOver);
        requiredRunRate = remBalls > 0 ? Number(((remRuns / remBalls) * 6).toFixed(2)) : null;
      }

      return {
        id: m.id,
        title: m.title,
        tournament: m.tournament,
        venue: m.venue,
        teamA: m.teamA,
        teamAShort: m.teamAShort,
        teamB: m.teamB,
        teamBShort: m.teamBShort,
        status: m.status,
        currentInnings: m.currentInnings,
        maxOvers: m.maxOvers,
        score: inn
          ? {
              matchId: m.id,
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
              maxOvers: m.maxOvers,
              status: m.status,
            }
          : null,
      };
    });

    res.json({ matches: formatted });
  } catch (err) {
    next(err);
  }
});

matchesRouter.get('/:id', async (req, res, next) => {
  try {
    const match = await prisma.match.findUnique({
      where: { id: req.params.id },
      include: {
        summaries: {
          orderBy: { inningsNumber: 'asc' },
        },
        innings: {
          orderBy: { inningsNumber: 'asc' },
          include: {
            battingStats: { orderBy: { battingOrder: 'asc' } },
            bowlingStats: { orderBy: { id: 'asc' } },
          },
        },
      },
    });

    if (!match) {
      throw new AppError(404, 'Match not found', 'MATCH_NOT_FOUND');
    }

    const activeInnings =
      match.innings.find((i) => i.inningsNumber === match.currentInnings) ??
      match.innings[match.innings.length - 1];

    const runRate = activeInnings
      ? calculateRunRate(activeInnings.totalRuns, activeInnings.overs, activeInnings.ballsInOver)
      : 0;
    let requiredRunRate: number | null = null;
    if (activeInnings && activeInnings.target !== null) {
      const remRuns = Math.max(0, activeInnings.target - activeInnings.totalRuns);
      const remBalls = match.maxOvers * 6 - (activeInnings.overs * 6 + activeInnings.ballsInOver);
      requiredRunRate = remBalls > 0 ? Number(((remRuns / remBalls) * 6).toFixed(2)) : null;
    }

    res.json({
      match: {
        id: match.id,
        title: match.title,
        tournament: match.tournament,
        venue: match.venue,
        teamA: match.teamA,
        teamAShort: match.teamAShort,
        teamB: match.teamB,
        teamBShort: match.teamBShort,
        status: match.status,
        currentInnings: match.currentInnings,
        maxOvers: match.maxOvers,
        latestSeq: Math.max(0, match.nextSeq - 1),
      },
      score: activeInnings
        ? {
            matchId: match.id,
            inningsNumber: activeInnings.inningsNumber,
            battingTeam: activeInnings.battingTeam,
            bowlingTeam: activeInnings.bowlingTeam,
            totalRuns: activeInnings.totalRuns,
            wickets: activeInnings.wickets,
            overs: activeInnings.overs,
            ballsInOver: activeInnings.ballsInOver,
            oversDisplay: `${activeInnings.overs}.${activeInnings.ballsInOver}`,
            runRate,
            requiredRunRate,
            target: activeInnings.target,
            maxOvers: match.maxOvers,
            status: match.status,
          }
        : null,
      battingStats: (activeInnings?.battingStats ?? []).map((b) => ({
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
      })),
      bowlingStats: (activeInnings?.bowlingStats ?? []).map((b) => ({
        id: b.id,
        playerName: b.playerName,
        overs: b.overs,
        ballsInOver: b.ballsInOver,
        maidens: b.maidens,
        runsConceded: b.runsConceded,
        wickets: b.wickets,
        economy: calculateEconomy(b.runsConceded, b.overs, b.ballsInOver),
        isCurrentBowler: b.isCurrentBowler,
      })),
      inningsSummaries: (match.summaries ?? []).map((s) => ({
        id: s.id,
        matchId: s.matchId,
        inningsNumber: s.inningsNumber,
        battingTeam: s.battingTeam,
        bowlingTeam: s.bowlingTeam,
        totalRuns: s.totalRuns,
        wickets: s.wickets,
        oversDisplay: s.oversDisplay,
        summaryText: s.summaryText,
        highlights: s.highlights,
        source: s.source,
        createdAt: s.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    next(err);
  }
});

matchesRouter.get('/:id/balls', async (req, res, next) => {
  try {
    const matchId = req.params.id;
    const sinceParam = req.query.since;
    const since = sinceParam !== undefined ? Math.max(0, Number.parseInt(String(sinceParam), 10) || 0) : 0;

    const match = await prisma.match.findUnique({ where: { id: matchId } });
    if (!match) {
      throw new AppError(404, 'Match not found', 'MATCH_NOT_FOUND');
    }

    const balls =
      since === 0
        ? (
            await prisma.ball.findMany({
              where: { matchId },
              include: { commentary: true },
              orderBy: { seq: 'desc' },
              take: 250,
            })
          ).reverse()
        : await prisma.ball.findMany({
            where: {
              matchId,
              seq: { gt: since },
            },
            include: { commentary: true },
            orderBy: { seq: 'asc' },
            take: 500,
          });

    res.json({
      balls: balls.map((b) => ({
        id: b.id,
        seq: b.seq,
        matchId: b.matchId,
        inningsNumber: b.inningsNumber,
        overNumber: b.overNumber,
        ballNumber: b.ballNumber,
        runs: b.runs,
        extras: b.extras,
        totalRuns: b.totalRuns,
        extraType: b.extraType,
        isWicket: b.isWicket,
        wicketType: b.wicketType,
        dismissedBatter: b.dismissedBatter,
        isLegal: b.isLegal,
        isFour: b.isFour,
        isSix: b.isSix,
        batterName: b.batterName,
        nonStrikerName: b.nonStrikerName,
        bowlerName: b.bowlerName,
        createdAt: b.createdAt.toISOString(),
        commentary: b.commentary
          ? {
              id: b.commentary.id,
              ballId: b.commentary.ballId,
              seq: b.commentary.seq,
              text: b.commentary.text,
              source: b.commentary.source,
              createdAt: b.commentary.createdAt.toISOString(),
            }
          : null,
      })),
    });
  } catch (err) {
    next(err);
  }
});

matchesRouter.post('/:id/predictions', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = predictionSchema.parse(req.body);
    const prediction = await submitPrediction({
      userId: req.user!.id,
      matchId: getParamId(req),
      innings: parsed.innings,
      over: parsed.over,
      bucket: parsed.bucket,
    });

    res.status(201).json({
      prediction: {
        id: prediction.id,
        matchId: prediction.matchId,
        userId: prediction.userId,
        innings: prediction.innings,
        over: prediction.over,
        bucket: prediction.bucket,
        status: prediction.status,
        actualRuns: prediction.actualRuns,
        actualBucket: prediction.actualBucket,
        pointsAwarded: prediction.pointsAwarded,
        createdAt: prediction.createdAt.toISOString(),
      },
    });
  } catch (err) {
    next(err);
  }
});

matchesRouter.get('/:id/predictions/me', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const predictions = await prisma.prediction.findMany({
      where: {
        matchId: getParamId(req),
        userId: req.user!.id,
      },
      orderBy: [{ innings: 'desc' }, { over: 'desc' }],
      take: 25,
    });

    res.json({
      predictions: predictions.map((p) => ({
        id: p.id,
        matchId: p.matchId,
        userId: p.userId,
        innings: p.innings,
        over: p.over,
        bucket: p.bucket,
        status: p.status,
        actualRuns: p.actualRuns,
        actualBucket: p.actualBucket,
        pointsAwarded: p.pointsAwarded,
        createdAt: p.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    next(err);
  }
});

matchesRouter.get('/:id/leaderboard', async (req, res, next) => {
  try {
    const entries = await getLeaderboard(req.params.id);
    res.json({ leaderboard: entries });
  } catch (err) {
    next(err);
  }
});

matchesRouter.get('/:id/chat', async (req, res, next) => {
  try {
    const messages = await prisma.chatMessage.findMany({
      where: { matchId: req.params.id },
      include: { user: { select: { id: true, name: true, role: true } } },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    res.json({
      messages: messages.reverse().map((m) => ({
        id: m.id,
        matchId: m.matchId,
        userId: m.userId,
        userName: m.user.name,
        userRole: m.user.role,
        text: m.text,
        createdAt: m.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    next(err);
  }
});

matchesRouter.post('/:id/chat', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const matchId = getParamId(req);
    const parsed = chatSchema.parse(req.body);

    const match = await prisma.match.findUnique({ where: { id: matchId } });
    if (!match) {
      throw new AppError(404, 'Match not found', 'MATCH_NOT_FOUND');
    }

    // Rate limit: 5 messages per 10 seconds per user
    const rl = await pubSubBus.checkRateLimit(`chat:${req.user!.id}`, 5, 10_000);
    if (!rl.allowed) {
      res.status(429).json({
        error: `Rate limit exceeded. Try again in ${rl.retryAfterSec}s.`,
        code: 'RATE_LIMITED',
      });
      return;
    }

    // AI moderation (HTTP 422 for blocked messages)
    const mod = await moderateChatMessage(parsed.text);
    if (!mod.allowed) {
      res.status(422).json({
        error: mod.reason || 'Message violates community guidelines.',
        code: 'MODERATION_BLOCKED',
      });
      return;
    }

    const saved = await prisma.chatMessage.create({
      data: {
        matchId,
        userId: req.user!.id,
        text: parsed.text,
      },
    });

    const dto = {
      id: saved.id,
      matchId: saved.matchId,
      userId: saved.userId,
      userName: req.user!.name,
      userRole: req.user!.role,
      text: saved.text,
      createdAt: saved.createdAt.toISOString(),
    };

    await wsHub.publishChat({
      type: 'chat',
      matchId,
      message: dto,
    });

    res.status(201).json({ message: dto });
  } catch (err) {
    next(err);
  }
});

matchesRouter.post('/:id/ask', async (req, res, next) => {
  try {
    const parsed = askMatchSchema.parse(req.body);
    const matchId = req.params.id;

    const match = await prisma.match.findUnique({ where: { id: matchId } });
    if (!match) {
      throw new AppError(404, 'Match not found', 'MATCH_NOT_FOUND');
    }

    const result = await askTheMatch(matchId, parsed.question);
    res.json({
      answer: result.answer,
      groundedFacts: result.facts,
    });
  } catch (err) {
    next(err);
  }
});

matchesRouter.post('/:id/simulate', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const matchId = getParamId(req);
    const action = (req.body?.action as string | undefined) || 'tick';

    if (action === 'start') {
      simulatorService.start(matchId);
      res.json({ status: 'started', simulator: simulatorService.getStatus() });
      return;
    }

    if (action === 'stop') {
      simulatorService.stop();
      res.json({ status: 'stopped', simulator: simulatorService.getStatus() });
      return;
    }

    const event = await simulatorService.tick(matchId);
    res.json({
      status: 'simulated',
      event,
      simulator: simulatorService.getStatus(),
    });
  } catch (err) {
    next(err);
  }
});

matchesRouter.get('/:id/admin/stats', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const matchId = getParamId(req);
    const [ballCount, predictionCount, chatCount, userCount] = await Promise.all([
      prisma.ball.count({ where: { matchId } }),
      prisma.prediction.count({ where: { matchId } }),
      prisma.chatMessage.count({ where: { matchId } }),
      prisma.user.count(),
    ]);

    res.json({
      matchId,
      connectedClients: wsHub.getConnectedClientCount(matchId),
      totalConnectedClients: wsHub.getConnectedClientCount(),
      redisConnected: pubSubBus.isConnected(),
      simulator: simulatorService.getStatus(),
      counts: {
        balls: ballCount,
        predictions: predictionCount,
        chatMessages: chatCount,
        registeredUsers: userCount,
      },
    });
  } catch (err) {
    next(err);
  }
});
