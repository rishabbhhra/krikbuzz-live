import assert from 'assert';
import { WebSocket } from 'ws';

const API_BASE = process.env.E2E_API_URL || 'http://localhost:4000';
const WS_BASE = process.env.E2E_WS_URL || 'ws://localhost:4000/ws';

async function api<T>(path: string, options: RequestInit & { token?: string } = {}): Promise<{ status: number; data: T }> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (options.token) headers['Authorization'] = `Bearer ${options.token}`;
  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  const data = (await res.json()) as T;
  return { status: res.status, data };
}

async function run() {
  const results: Array<{ step: string; status: 'PASS' | 'FAIL'; evidence: string }> = [];

  const record = (step: string, fn: () => Promise<string>) =>
    fn().then((evidence) => {
      results.push({ step, status: 'PASS', evidence });
    });

  // 1. Health check
  await record('1. Health Check', async () => {
    const res = await api<{ status: string }>('/api/health');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.status, 'ok');
    return 'GET /api/health -> 200 {"status":"ok"}';
  });

  // 2 & 3. Signup + Login
  const email = `eval_${Date.now()}@example.com`;
  let token = '';
  await record('2. Fan Signup & Login', async () => {
    const signup = await api<{ token: string; user: { role: string } }>('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify({ email, password: 'Password123!', name: 'Evaluator Fan' }),
    });
    assert.strictEqual(signup.status, 201);
    assert.strictEqual(signup.data.user.role, 'FAN');

    const login = await api<{ token: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password: 'Password123!' }),
    });
    assert.strictEqual(login.status, 200);
    token = login.data.token;
    return `Created & logged in ${email} (role=FAN)`;
  });

  // 4. Open demo match
  let latestSeq = 0;
  let currentInnings = 1;
  let currentOvers = 0;
  let currentBallsInOver = 0;
  await record('3. Fetch Live Demo Match', async () => {
    const res = await api<{
      match: { id: string; latestSeq: number; currentInnings: number };
      score: { overs: number; ballsInOver: number; totalRuns: number; wickets: number };
    }>('/api/matches/demo');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.match.id, 'demo');
    latestSeq = res.data.match.latestSeq;
    currentInnings = res.data.match.currentInnings;
    currentOvers = res.data.score.overs;
    currentBallsInOver = res.data.score.ballsInOver;
    return `Match demo live at seq=${latestSeq}, score=${res.data.score.totalRuns}/${res.data.score.wickets}`;
  });

  // 5 & 6. Live WebSocket + Disconnect + Reconnect Missed-Ball Replay
  await record('4. Live WebSocket & Reconnect Replay', async () => {
    const seenSeqs: number[] = [];

    await new Promise<void>((resolve, reject) => {
      const ws = new WebSocket(`${WS_BASE}?matchId=demo&since=${latestSeq}`);
      const timer = setTimeout(() => {
        ws.close();
        reject(new Error('Timed out waiting for live ball on WebSocket'));
      }, 8000);

      ws.on('message', (raw) => {
        const msg = JSON.parse(raw.toString());
        if (msg.type === 'ball') {
          seenSeqs.push(msg.seq);
          clearTimeout(timer);
          ws.close();
          resolve();
        }
      });
      ws.on('error', reject);
    });

    const disconnectedAtSeq = seenSeqs[seenSeqs.length - 1];
    // Wait 4 seconds while disconnected so simulator generates >= 1 ball
    await new Promise((r) => setTimeout(r, 4000));

    const replayedSeqs: number[] = [];
    let replayedCount = 0;
    await new Promise<void>((resolve, reject) => {
      const ws = new WebSocket(`${WS_BASE}?matchId=demo&since=${disconnectedAtSeq}`);
      const timer = setTimeout(() => {
        ws.close();
        reject(new Error('Timed out waiting for reconnect replay'));
      }, 6000);

      ws.on('message', (raw) => {
        const msg = JSON.parse(raw.toString());
        if (msg.type === 'ball') {
          assert(!replayedSeqs.includes(msg.seq), `Duplicate seq ${msg.seq} received`);
          replayedSeqs.push(msg.seq);
        } else if (msg.type === 'connected') {
          replayedCount = msg.replayedCount;
          clearTimeout(timer);
          ws.close();
          resolve();
        }
      });
      ws.on('error', reject);
    });

    assert(replayedCount >= 1, `Expected >=1 replayed ball after 4s disconnect, got ${replayedCount}`);
    return `Live seq=${disconnectedAtSeq}; after 4s offline replayed ${replayedCount} missed ball(s) [${replayedSeqs.join(',')}] with 0 duplicates`;
  });

  // 7 & 8. Prediction submission + Duplicate prevention
  await record('5. Prediction Submission & Duplicate Prevention', async () => {
    const fresh = await api<{
      match: { currentInnings: number };
      score: { overs: number; ballsInOver: number; maxOvers: number };
    }>('/api/matches/demo');

    currentInnings = fresh.data.match.currentInnings;
    currentOvers = fresh.data.score.overs;
    currentBallsInOver = fresh.data.score.ballsInOver;
    const targetOver = Math.min(
      fresh.data.score.maxOvers,
      currentBallsInOver > 0 ? currentOvers + 2 : currentOvers + 1
    );

    const [p1, p2] = await Promise.all([
      api('/api/matches/demo/predictions', {
        method: 'POST',
        token,
        body: JSON.stringify({ innings: currentInnings, over: targetOver, bucket: '6-10' }),
      }),
      api('/api/matches/demo/predictions', {
        method: 'POST',
        token,
        body: JSON.stringify({ innings: currentInnings, over: targetOver, bucket: '11+' }),
      }),
    ]);

    const statuses = [p1.status, p2.status].sort();
    assert.deepStrictEqual(statuses, [201, 409], `Expected [201, 409] on concurrent duplicate, got ${statuses}`);
    return `Concurrent prediction for Inn ${currentInnings} Ov ${targetOver} -> 201 Created & 409 Duplicate`;
  });

  // 9. Leaderboard
  await record('6. Leaderboard Retrieval', async () => {
    const res = await api<{ leaderboard: unknown[] }>('/api/matches/demo/leaderboard');
    assert.strictEqual(res.status, 200);
    assert(Array.isArray(res.data.leaderboard));
    return `GET /api/matches/demo/leaderboard -> 200 (${res.data.leaderboard.length} entries)`;
  });

  // 10. Fan Chat, Moderation (422), and Rate Limit (429)
  await record('7. Fan Chat, AI Moderation & Rate Limit', async () => {
    const okChat = await api('/api/matches/demo/chat', {
      method: 'POST',
      token,
      body: JSON.stringify({ text: 'Great match today!' }),
    });
    assert.strictEqual(okChat.status, 201);

    const blockedChat = await api('/api/matches/demo/chat', {
      method: 'POST',
      token,
      body: JSON.stringify({ text: 'I will kill you' }),
    });
    assert.strictEqual(blockedChat.status, 422);

    let got429 = false;
    for (let i = 0; i < 6; i++) {
      const r = await api('/api/matches/demo/chat', {
        method: 'POST',
        token,
        body: JSON.stringify({ text: `Cheer #${i}` }),
      });
      if (r.status === 429) {
        got429 = true;
        break;
      }
    }
    assert(got429, 'Expected 429 rate limit after >5 messages in 10s');
    return 'Valid chat=201, Harmful chat=422, 6th msg in 10s=429';
  });

  // 11 & 12. Ask the Match (Factual + Unanswerable Refusal)
  await record('8. Ask the Match Grounding & Refusal', async () => {
    const q1 = await api<{ answer: string }>('/api/matches/demo/ask', {
      method: 'POST',
      body: JSON.stringify({ question: 'What is the current run rate?' }),
    });
    assert.strictEqual(q1.status, 200);
    assert(q1.data.answer.length > 10);

    const q2 = await api<{ answer: string }>('/api/matches/demo/ask', {
      method: 'POST',
      body: JSON.stringify({ question: 'What is the weather forecast tomorrow?' }),
    });
    assert.strictEqual(q2.status, 200);
    assert(q2.data.answer.toLowerCase().includes('unavailable'));
    return `Factual answered; unanswerable refused ("unavailable")`;
  });

  // 13. Fan cannot access Admin endpoints
  await record('9. RBAC Admin Endpoint Protection', async () => {
    const sim = await api('/api/matches/demo/simulate', {
      method: 'POST',
      token,
      body: JSON.stringify({ action: 'tick' }),
    });
    assert.strictEqual(sim.status, 403);

    const stats = await api('/api/matches/demo/admin/stats', { token });
    assert.strictEqual(stats.status, 403);
    return 'Fan blocked with 403 Forbidden on /simulate and /admin/stats';
  });

  console.log('\n=== EXTERNAL EVALUATOR E2E REPORT ===');
  for (const r of results) {
    console.log(`[${r.status}] ${r.step} — ${r.evidence}`);
  }
  console.log(`Total: ${results.length}/${results.length} PASSED\n`);
}

run().catch((err) => {
  console.error('E2E Evaluator Test Failed:', err);
  process.exit(1);
});
