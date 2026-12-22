import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';

// In-memory store backing Prisma mock for self-contained API integration tests
const mem = {
  users: [] as Array<{ id: string; email: string; name: string; passwordHash: string; role: 'FAN' | 'ADMIN'; createdAt: Date }>,
  matches: [
    {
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
      nextSeq: 4,
      createdAt: new Date(),
    },
  ],
  innings: [
    {
      id: 'inn-1',
      matchId: 'demo',
      inningsNumber: 1,
      battingTeam: 'India',
      bowlingTeam: 'Australia',
      totalRuns: 14,
      wickets: 1,
      overs: 1,
      ballsInOver: 0,
      target: null as number | null,
      isCompleted: false,
    },
  ],
  balls: [
    {
      id: 'b-1',
      matchId: 'demo',
      inningsId: 'inn-1',
      inningsNumber: 1,
      seq: 1,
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
      createdAt: new Date(),
      commentary: null,
    },
    {
      id: 'b-2',
      matchId: 'demo',
      inningsId: 'inn-1',
      inningsNumber: 1,
      seq: 2,
      overNumber: 1,
      ballNumber: 2,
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
      batterName: 'Rohit Sharma',
      nonStrikerName: 'Yashasvi Jaiswal',
      bowlerName: 'Pat Cummins',
      createdAt: new Date(),
      commentary: null,
    },
    {
      id: 'b-3',
      matchId: 'demo',
      inningsId: 'inn-1',
      inningsNumber: 1,
      seq: 3,
      overNumber: 1,
      ballNumber: 3,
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
      createdAt: new Date(),
      commentary: null,
    },
  ],
  predictions: [] as Array<Record<string, unknown>>,
  chatMessages: [] as Array<Record<string, unknown>>,
  leaderboardEntries: [] as Array<Record<string, unknown>>,
};

vi.mock('../lib/prisma.js', () => ({
  prisma: {
    user: {
      findUnique: vi.fn(async ({ where }: { where: { email?: string } }) =>
        mem.users.find((u) => u.email === where.email) ?? null
      ),
      create: vi.fn(async ({ data }: { data: { email: string; name: string; passwordHash: string; role: 'FAN' | 'ADMIN' } }) => {
        const user = { id: `u-${mem.users.length + 1}`, ...data, createdAt: new Date() };
        mem.users.push(user);
        return user;
      }),
      count: vi.fn(async () => mem.users.length),
    },
    match: {
      findMany: vi.fn(async () =>
        mem.matches.map((m) => ({
          ...m,
          innings: mem.innings.filter((i) => i.matchId === m.id),
        }))
      ),
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) => {
        const m = mem.matches.find((x) => x.id === where.id);
        if (!m) return null;
        return {
          ...m,
          innings: mem.innings.filter((i) => i.matchId === m.id).map((i) => ({
            ...i,
            battingStats: [
              { id: 'bs-1', playerName: 'Rohit Sharma', battingOrder: 1, runs: 14, balls: 3, fours: 2, sixes: 1, isOut: false, dismissalText: null, isOnStrike: true, isAtCrease: true },
            ],
            bowlingStats: [
              { id: 'bw-1', playerName: 'Pat Cummins', overs: 1, ballsInOver: 0, maidens: 0, runsConceded: 14, wickets: 1, isCurrentBowler: true },
            ],
          })),
        };
      }),
    },
    ball: {
      findMany: vi.fn(async ({ where }: { where: { matchId?: string; seq?: { gt: number }; inningsId?: string; overNumber?: number } }) => {
        return mem.balls.filter((b) => {
          if (where.matchId && b.matchId !== where.matchId) return false;
          if (where.seq?.gt !== undefined && b.seq <= where.seq.gt) return false;
          if (where.inningsId && b.inningsId !== where.inningsId) return false;
          if (where.overNumber !== undefined && b.overNumber !== where.overNumber) return false;
          return true;
        });
      }),
      count: vi.fn(async ({ where }: { where: { inningsId?: string; overNumber?: number } }) =>
        mem.balls.filter((b) => b.inningsId === where.inningsId && b.overNumber === where.overNumber).length
      ),
    },
    prediction: {
      findUnique: vi.fn(async ({ where }: { where: { userId_matchId_innings_over: { userId: string; matchId: string; innings: number; over: number } } }) => {
        const k = where.userId_matchId_innings_over;
        return (
          mem.predictions.find(
            (p) => p.userId === k.userId && p.matchId === k.matchId && p.innings === k.innings && p.over === k.over
          ) ?? null
        );
      }),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const p = {
          id: `pred-${mem.predictions.length + 1}`,
          ...data,
          actualRuns: null,
          actualBucket: null,
          pointsAwarded: 0,
          createdAt: new Date(),
        };
        mem.predictions.push(p);
        return p;
      }),
    },
    leaderboardEntry: {
      findMany: vi.fn(async () => mem.leaderboardEntries),
    },
    chatMessage: {
      findMany: vi.fn(async () => mem.chatMessages),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const msg = { id: `msg-${mem.chatMessages.length + 1}`, ...data, createdAt: new Date() };
        mem.chatMessages.push(msg);
        return msg;
      }),
    },
  },
}));

import { createApp } from '../app.js';

describe('Krikbuzz Live REST API Integration', () => {
  const app = createApp();

  beforeEach(async () => {
    mem.users = [];
    mem.predictions = [];
    mem.chatMessages = [];
    const adminHash = await bcrypt.hash('AdminPass123!', 10);
    mem.users.push({
      id: 'admin-1',
      email: 'admin@krikbuzz.live',
      name: 'Admin',
      passwordHash: adminHash,
      role: 'ADMIN',
      createdAt: new Date(),
    });
  });

  it('GET /api/health returns { status: "ok" }', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('handles signup, login, and role-based access control', async () => {
    const signupRes = await request(app).post('/api/auth/signup').send({
      email: 'fan@example.com',
      password: 'password123',
      name: 'Cricket Fan',
    });
    expect(signupRes.status).toBe(201);
    expect(signupRes.body.token).toBeTruthy();
    expect(signupRes.body.user.role).toBe('FAN');

    const fanToken = signupRes.body.token;

    // Fan cannot call admin simulate endpoint
    const forbiddenRes = await request(app)
      .post('/api/matches/demo/simulate')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ action: 'tick' });
    expect(forbiddenRes.status).toBe(403);

    // Admin login succeeds
    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'admin@krikbuzz.live',
      password: 'AdminPass123!',
    });
    expect(adminLogin.status).toBe(200);
    expect(adminLogin.body.user.role).toBe('ADMIN');
  });

  it('returns missed balls after ?since=<seq> in ascending order', async () => {
    const res = await request(app).get('/api/matches/demo/balls?since=1');
    expect(res.status).toBe(200);
    expect(res.body.balls).toHaveLength(2);
    expect(res.body.balls[0].seq).toBe(2);
    expect(res.body.balls[1].seq).toBe(3);
  });

  it('enforces over locking and duplicate prevention on predictions', async () => {
    const signupRes = await request(app).post('/api/auth/signup').send({
      email: 'predfan@example.com',
      password: 'password123',
      name: 'Predictor',
    });
    const token = signupRes.body.token;

    // Over 1 is already completed -> locked
    const lockedRes = await request(app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${token}`)
      .send({ innings: 1, over: 1, bucket: '6-10' });
    expect(lockedRes.status).toBe(400);

    // Over 2 is open -> succeeds
    const okRes = await request(app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${token}`)
      .send({ innings: 1, over: 2, bucket: '6-10' });
    expect(okRes.status).toBe(201);

    // Duplicate prediction for Over 2 -> 409
    const dupRes = await request(app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${token}`)
      .send({ innings: 1, over: 2, bucket: '11+' });
    expect(dupRes.status).toBe(409);
  });

  it('enforces AI moderation (422) and rate limit (429) on fan chat', async () => {
    const signupRes = await request(app).post('/api/auth/signup').send({
      email: 'chatfan@example.com',
      password: 'password123',
      name: 'Chatter',
    });
    const token = signupRes.body.token;

    // 5 valid messages succeed, 6th within 10s -> 429
    for (let i = 0; i < 5; i++) {
      const ok = await request(app)
        .post('/api/matches/demo/chat')
        .set('Authorization', `Bearer ${token}`)
        .send({ text: `Go India! #${i}` });
      expect(ok.status).toBe(201);
    }

    const rlRes = await request(app)
      .post('/api/matches/demo/chat')
      .set('Authorization', `Bearer ${token}`)
      .send({ text: 'One too many!' });
    expect(rlRes.status).toBe(429);

    // Separate user tests AI moderation -> 422
    const modUser = await request(app).post('/api/auth/signup').send({
      email: 'modfan@example.com',
      password: 'password123',
      name: 'ModTester',
    });
    const modRes = await request(app)
      .post('/api/matches/demo/chat')
      .set('Authorization', `Bearer ${modUser.body.token}`)
      .send({ text: 'I will kill you' });
    expect(modRes.status).toBe(422);
  });

  it('grounds Ask the Match answers in backend queries', async () => {
    const res = await request(app)
      .post('/api/matches/demo/ask')
      .send({ question: 'Who is the top scorer?' });
    expect(res.status).toBe(200);
    expect(res.body.answer).toContain('Rohit Sharma');
  });
});
