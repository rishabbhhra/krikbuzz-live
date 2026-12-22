import http from 'http';
import assert from 'assert';
import { WebSocket } from 'ws';
import { BallWsEvent } from '../packages/shared/src/types.js';
import { prisma } from '../apps/api/src/lib/prisma.js';
import { wsHub } from '../apps/api/src/services/wsService.js';

interface PersistedBallRecord {
  id: string;
  matchId: string;
  inningsId: string;
  inningsNumber: number;
  seq: number;
  overNumber: number;
  ballNumber: number;
  runs: number;
  extras: number;
  totalRuns: number;
  extraType: 'NONE';
  isWicket: boolean;
  wicketType: null;
  dismissedBatter: null;
  isLegal: boolean;
  isFour: boolean;
  isSix: boolean;
  batterName: string;
  nonStrikerName: string;
  bowlerName: string;
  createdAt: Date;
  commentary: null;
  innings: {
    battingTeam: string;
    bowlingTeam: string;
    totalRuns: number;
    wickets: number;
    overs: number;
    ballsInOver: number;
    target: number | null;
  };
}

function makeBallEvent(seq: number): BallWsEvent {
  return {
    type: 'ball',
    seq,
    matchId: 'demo',
    ball: {
      id: `ball-${seq}`,
      seq,
      matchId: 'demo',
      inningsNumber: 1,
      overNumber: Math.floor((seq - 1) / 6) + 1,
      ballNumber: ((seq - 1) % 6) + 1,
      runs: seq % 4,
      extras: 0,
      totalRuns: seq % 4,
      extraType: 'NONE',
      isWicket: false,
      wicketType: null,
      dismissedBatter: null,
      isLegal: true,
      isFour: false,
      isSix: false,
      batterName: 'Virat Kohli',
      nonStrikerName: 'Rohit Sharma',
      bowlerName: 'Pat Cummins',
      createdAt: new Date().toISOString(),
    },
    score: {
      matchId: 'demo',
      inningsNumber: 1,
      battingTeam: 'India',
      bowlingTeam: 'Australia',
      totalRuns: seq * 2,
      wickets: 0,
      overs: Math.floor(seq / 6),
      ballsInOver: seq % 6,
      oversDisplay: `${Math.floor(seq / 6)}.${seq % 6}`,
      runRate: 8.5,
      requiredRunRate: null,
      target: null,
      maxOvers: 20,
      status: 'LIVE',
    },
    commentary: null,
  };
}

async function run() {
  const persistedBalls: PersistedBallRecord[] = [];

  // Patch prisma methods for self-contained WS concurrency & replay verification
  (prisma as unknown as Record<string, unknown>).ball = {
    findMany: async ({ where }: { where: { matchId: string; seq: { gt: number } } }) =>
      persistedBalls.filter((b) => b.matchId === where.matchId && b.seq > where.seq.gt),
  };
  (prisma as unknown as Record<string, unknown>).match = {
    findUnique: async () => ({ id: 'demo', maxOvers: 20, status: 'LIVE' }),
  };

  const server = http.createServer();
  await wsHub.attach(server);

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  assert(addr && typeof addr === 'object', 'Failed to bind test server');
  const wsBase = `ws://127.0.0.1:${addr.port}/ws`;

  const CLIENT_COUNT = 50;
  const receivedByClient = new Map<number, number[]>();
  const sockets: WebSocket[] = [];

  // 1. Connect 50 concurrent clients
  await Promise.all(
    Array.from({ length: CLIENT_COUNT }, (_, idx) => {
      return new Promise<void>((resolve, reject) => {
        const ws = new WebSocket(`${wsBase}?matchId=demo&since=0`);
        receivedByClient.set(idx, []);
        sockets.push(ws);

        ws.on('message', (raw) => {
          const msg = JSON.parse(raw.toString());
          if (msg.type === 'connected') {
            resolve();
          } else if (msg.type === 'ball') {
            receivedByClient.get(idx)!.push(msg.seq);
          }
        });
        ws.on('error', reject);
      });
    })
  );

  assert.strictEqual(wsHub.getConnectedClientCount('demo'), CLIENT_COUNT, 'Expected 50 connected clients');

  // 2. Publish 5 live balls and measure fan-out latency
  const startMs = Date.now();
  for (let seq = 1; seq <= 5; seq++) {
    const ev = makeBallEvent(seq);
    persistedBalls.push({
      ...ev.ball,
      inningsId: 'inn-1',
      extraType: 'NONE',
      createdAt: new Date(),
      commentary: null,
      innings: {
        battingTeam: 'India',
        bowlingTeam: 'Australia',
        totalRuns: ev.score.totalRuns,
        wickets: 0,
        overs: ev.score.overs,
        ballsInOver: ev.score.ballsInOver,
        target: null,
      },
    });
    await wsHub.publishBall(ev);
  }

  // Wait briefly for all 50 clients to receive seq 1..5
  await new Promise((r) => setTimeout(r, 200));
  const elapsedMs = Date.now() - startMs;
  assert(elapsedMs < 1000, `Expected <1000ms fan-out, took ${elapsedMs}ms`);

  for (let idx = 0; idx < CLIENT_COUNT; idx++) {
    assert.deepStrictEqual(receivedByClient.get(idx), [1, 2, 3, 4, 5], `Client ${idx} missed balls`);
  }

  // 3. Disconnect first 10 clients, publish seq 6..8, then reconnect with ?since=5
  for (let idx = 0; idx < 10; idx++) {
    sockets[idx].close();
  }
  await new Promise((r) => setTimeout(r, 100));

  for (let seq = 6; seq <= 8; seq++) {
    const ev = makeBallEvent(seq);
    persistedBalls.push({
      ...ev.ball,
      inningsId: 'inn-1',
      extraType: 'NONE',
      createdAt: new Date(),
      commentary: null,
      innings: {
        battingTeam: 'India',
        bowlingTeam: 'Australia',
        totalRuns: ev.score.totalRuns,
        wickets: 0,
        overs: ev.score.overs,
        ballsInOver: ev.score.ballsInOver,
        target: null,
      },
    });
    await wsHub.publishBall(ev);
  }

  await Promise.all(
    Array.from({ length: 10 }, (_, idx) => {
      return new Promise<void>((resolve, reject) => {
        const ws = new WebSocket(`${wsBase}?matchId=demo&since=5`);
        sockets[idx] = ws;
        ws.on('message', (raw) => {
          const msg = JSON.parse(raw.toString());
          if (msg.type === 'ball') {
            receivedByClient.get(idx)!.push(msg.seq);
          } else if (msg.type === 'connected') {
            assert.strictEqual(msg.replayedCount, 3, 'Expected 3 replayed missed balls');
            resolve();
          }
        });
        ws.on('error', reject);
      });
    })
  );

  await new Promise((r) => setTimeout(r, 150));

  for (let idx = 0; idx < CLIENT_COUNT; idx++) {
    assert.deepStrictEqual(
      receivedByClient.get(idx),
      [1, 2, 3, 4, 5, 6, 7, 8],
      `Client ${idx} sequence mismatch after reconnect`
    );
  }

  for (const s of sockets) s.close();
  await wsHub.close();
  await new Promise<void>((resolve) => server.close(() => resolve()));

  console.log(`PASS: 50 concurrent WebSocket clients + missed-ball replay verified in ${elapsedMs}ms.`);
}

run().catch((err) => {
  console.error('WS concurrency test failed:', err);
  process.exit(1);
});
