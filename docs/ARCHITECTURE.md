# Architecture, Data Model & Trade-Offs

## Architecture Diagram

```mermaid
flowchart LR
  Sim[Ball Simulator Service] -->|Transaction + Leader Lock| PG[(PostgreSQL / Prisma)]
  Sim -->|Publish Ball Event| Redis[(Redis Pub/Sub)]
  Sim -.->|Async Non-Blocking| AI[Gemini / Fallback AI]
  AI -->|Save Commentary & Summary| PG
  AI -->|Publish Update| Redis
  Redis -->|Fan-out| WS[WebSocket Hub /ws]
  WS -->|Replay seq > since| PG
  WS -->|Live + Replayed Events| Clients[Next.js Web Clients]
  Clients -->|REST API + JWT| API[Express REST API]
  API -->|Queries & Writes| PG
  API -->|Sliding-Window Rate Limit| Redis
```

## System Components
1. **Isolated Ball Simulator (`apps/api/src/services/simulatorService.ts`)**: Runs on a configurable backend interval (`SIMULATOR_INTERVAL_MS`), guarded by a Redis distributed lock (`acquireLeaderLock`) so scaled API instances do not duplicate ticks. Persists every delivery atomically in PostgreSQL and publishes immediately to Redis Pub/Sub.
2. **WebSocket Hub (`apps/api/src/services/wsService.ts`)**: Handles `/ws?matchId=demo&since=<seq>`, replays missed balls from PostgreSQL while buffering live events, and deduplicates using `lastSentSeq`.
3. **AI Services (`apps/api/src/services/aiService.ts`)**: `AIProvider` abstraction with `GeminiAIProvider` and deterministic fallbacks. Commentary and innings summaries run asynchronously post-broadcast; Ask the Match runs structured PostgreSQL queries before invoking Gemini.

## Data Model Overview

See [docs/DATABASE.md](DATABASE.md) for the full ER diagram. Core normalized Prisma models:
- `User`: Authentication (`email`, `passwordHash`, `role`: `FAN` | `ADMIN`).
- `Match` & `Innings`: Match metadata, `nextSeq` monotonic counter, batting/bowling teams, overs, wickets, target.
- `Ball` & `Commentary`: Every delivery (`@@unique([matchId, seq])`) and async AI commentary.
- `BattingStats` & `BowlingStats`: Per-innings batter and bowler figures (runs, balls, 4s, 6s, overs, maidens, wickets).
- `Prediction` & `LeaderboardEntry`: Over-level predictions (`@@unique([userId, matchId, innings, over])`) and ranked scores.
- `ChatMessage` & `InningsSummary`: Persistent fan chat and completed-innings AI summaries with 3 highlights.

## Key Engineering Trade-Offs
1. **Raw `ws` at `/ws` vs. Socket.IO**: Chose `ws` mounted at `/ws?matchId=demo&since=<seq>` so the endpoint, query parameters, and JSON frames match the exact API contract without Socket.IO protocol framing overhead. Trade-off: requires explicit client reconnect/backoff logic, which we implemented in `apps/web/src/app/matches/[id]/page.tsx`.
2. **PostgreSQL Sequence Replay vs. In-Memory Ring Buffer**: Replaying missed deliveries from PostgreSQL (`seq > since`) guarantees durability across server restarts. Trade-off: higher DB read load during mass reconnect storms (mitigated at 100k scale via Redis Sorted Set caching).
3. **Post-Broadcast Async AI vs. Inline AI**: Generating commentary and innings summaries *after* publishing the `ball` event keeps delivery latency sub-second regardless of Gemini API latency. Trade-off: commentary arrives briefly after the score update (`commentary_update` event).
4. **Redis with In-Process Fallback**: `pubSubBus` uses Redis Pub/Sub and sliding-window `ZSET` rate limiting when Redis is available, falling back to `EventEmitter` + `Map` in single-node dev/test environments. Trade-off: multi-instance horizontal scaling strictly requires Redis.

## Scaling to 100,000 Concurrent Fans
The local development environment validates 50 concurrent WebSocket clients, not 100,000-user load. To scale to 100,000 concurrent fans in production:
1. **Dedicated Simulator Worker**: Extract `simulatorService` into a single leader-elected worker (using Redis distributed lock / Redlock) so horizontally scaled API pods do not run duplicate simulation loops.
2. **Stateless WebSocket Edge Tier**: Run multiple stateless API/WS pods behind an L7 load balancer (ALB/Nginx/Envoy) with Redis Pub/Sub (or Redis Streams / Kafka) fanning out each ball event once per pod.
3. **Replay Caching in Redis**: Cache the last 200 `BallWsEvent` payloads in a Redis Sorted Set (`ZRANGEBYSCORE match:demo:balls (since +inf`) so 99% of reconnects replay from Redis memory rather than hitting PostgreSQL.
4. **PostgreSQL Read Replicas & PgBouncer**: Route `GET /api/matches/:id`, `/balls`, and `/leaderboard` reads to read replicas through connection pooling.
5. **Backpressure & Slow-Client Eviction**: Monitor `ws.bufferedAmount` per socket and drop/reconnect stalled clients so slow mobile connections never exhaust pod memory.
