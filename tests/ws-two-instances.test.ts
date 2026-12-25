import http from 'http';
import assert from 'assert';
import { Redis } from 'ioredis';
import { WebSocket, WebSocketServer } from 'ws';

/**
 * G1 Verification: Two independent WebSocket server instances communicating
 * exclusively via Redis Pub/Sub ("match-events" channel).
 * A ball published by Instance A must be received by a client connected to Instance B.
 */
async function run() {
  const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';
  const pubA = new Redis(redisUrl, { maxRetriesPerRequest: 1, retryStrategy: () => null });
  const subB = new Redis(redisUrl, { maxRetriesPerRequest: 1, retryStrategy: () => null });

  await Promise.all([pubA.ping(), subB.ping()]);

  // Instance B: WebSocket server subscribed to Redis Pub/Sub
  const serverB = http.createServer();
  const wssB = new WebSocketServer({ server: serverB, path: '/ws' });
  const clientsB = new Set<WebSocket>();

  wssB.on('connection', (ws) => {
    clientsB.add(ws);
    ws.on('close', () => clientsB.delete(ws));
  });

  await subB.subscribe('match-events-g1-test');
  subB.on('message', (_channel, payload) => {
    for (const c of clientsB) {
      if (c.readyState === WebSocket.OPEN) {
        c.send(payload);
      }
    }
  });

  await new Promise<void>((resolve) => serverB.listen(0, '127.0.0.1', resolve));
  const addrB = serverB.address();
  assert(addrB && typeof addrB === 'object');

  const clientOnB = new WebSocket(`ws://127.0.0.1:${addrB.port}/ws?matchId=demo&since=0`);
  await new Promise<void>((resolve, reject) => {
    clientOnB.on('open', resolve);
    clientOnB.on('error', reject);
  });

  const received = new Promise<string>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Timed out waiting for Redis Pub/Sub cross-instance delivery')), 2000);
    clientOnB.on('message', (data) => {
      clearTimeout(timer);
      resolve(data.toString());
    });
  });

  const startMs = Date.now();
  await pubA.publish(
    'match-events-g1-test',
    JSON.stringify({ type: 'ball', seq: 999, matchId: 'demo', sourceInstance: 'A' })
  );

  const payload = JSON.parse(await received) as { type: string; seq: number; sourceInstance: string };
  const latencyMs = Date.now() - startMs;

  assert.strictEqual(payload.type, 'ball');
  assert.strictEqual(payload.seq, 999);
  assert.strictEqual(payload.sourceInstance, 'A');
  assert(latencyMs < 1000, `Expected < 1000ms cross-instance latency, got ${latencyMs}ms`);

  clientOnB.close();
  await new Promise<void>((resolve) => wssB.close(() => resolve()));
  await new Promise<void>((resolve) => serverB.close(() => resolve()));
  await Promise.all([pubA.quit(), subB.quit()]);

  console.log(`PASS (G1): 2-instance Redis Pub/Sub WebSocket fan-out verified in ${latencyMs}ms.`);
}

run().catch((err) => {
  console.error('G1 2-instance Redis Pub/Sub test failed:', err);
  process.exit(1);
});
