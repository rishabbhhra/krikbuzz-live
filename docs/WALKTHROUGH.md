# Krikbuzz Live — 15–20 Minute Technical Walkthrough

## 1. Problem Understanding
Cricket fans expect sub-second score updates, accurate ball-by-ball rules (especially extras vs. legal balls), and resilience on flaky mobile networks without missing deliveries.

## 2. Live Product Demonstration Flow
1. Open `/` — show Featured Live Match (`demo`) streaming live.
2. Open `/matches/demo` — point out LIVE WebSocket indicator, batting/bowling scorecards, recent overs pills, Recharts runs-per-over chart, and AI commentary.
3. Click **Login** (`/login`) -> use Demo Fan Credentials (`fan@example.com`) or Sign Up.
4. Submit an over prediction (`0-5`, `6-10`, `11+`), show over locking once ball 1 bowls, and show leaderboard updates.
5. Send fan chat messages (and test a blocked message returning `422`).
6. Use **Ask the Match** with factual questions and an unanswerable question ("What is the weather forecast?").

## 3. Architecture & Live Event Pipeline
- `simulatorService.ts` runs on a 3s interval (guarded by a Redis distributed leader lock `sim:lock:demo` for multi-instance safety).
- Each ball is committed in a `prisma.$transaction` incrementing `Match.nextSeq`, updating `Innings`, `BattingStats`, `BowlingStats`, and inserting `Ball`.
- Immediately post-commit, `wsHub.publishBall()` publishes to Redis Pub/Sub (`match-events`), which fans out to all connected `/ws` clients.
- `generateBallCommentary()` runs asynchronously post-broadcast and emits `commentary_update`.

## 4. Reconnection & Race-Safe Replay
- Client tracks `lastSeqRef` and reconnects to `/ws?matchId=demo&since=<lastSeq>`.
- `wsService` sets `replaying = true`, queries PostgreSQL for `seq > since`, sends missed balls in ascending order, buffers any live Pub/Sub events arriving during the DB query, and flushes only events with `seq > lastSentSeq`.

## 5. Prediction Logic
- `POST /api/matches/:id/predictions` validates active innings, rejects started/completed overs (`ballsInOver > 0` or `ball.count > 0`), and enforces `@@unique([userId, matchId, innings, over])` (handling Prisma `P2002` as HTTP `409`).
- On the 6th legal delivery of an over, `scoreOverPredictions()` sums `Ball.totalRuns` (including extras) and awards `10` (exact), `3` (adjacent), or `0` points.

## 6. AI Design & Failure Case
- Explain `AIProvider` abstraction, DB-first grounding in `gatherGroundedMatchFacts()`, and the 30-question eval suite.
- Walk through the `since=0` oldest-vs-newest replay bug or the Ask the Match keyword-collision bug from `docs/FAILURE_ANALYSIS.md`.

## 7. Likely Evaluator Q&A
- **Q: Why `ws` at `/ws` instead of Socket.IO?**
  - *A*: The specification required the exact URL `/ws?matchId=demo&since=<seq>` and raw JSON `{ type: "ball", seq, ... }` frames; `ws` implements this directly with minimal overhead and explicit sequence-based replay.
- **Q: What happens if Gemini is slow or down?**
  - *A*: Commentary runs post-broadcast with a `3500ms` timeout and 1 retry, falling back to deterministic cricket commentary so the live scoreboard is never blocked.
- **Q: What changes at 100,000 concurrent users?**
  - *A*: Dedicated leader-elected simulator worker, multiple stateless WS pods behind an L7 load balancer with Redis Pub/Sub, Redis Sorted Set caching for the last 200 balls to offload reconnect replays from PostgreSQL, PgBouncer + read replicas, and slow-client backpressure eviction.
