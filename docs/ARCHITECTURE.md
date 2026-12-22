# Architecture & Scalability

## System Components
1. **Isolated Ball Simulator (`apps/api/src/services/simulatorService.ts`)**: Runs on a configurable backend interval (`SIMULATOR_INTERVAL_MS`), persists every delivery atomically in PostgreSQL, and publishes immediately to Redis Pub/Sub.
2. **WebSocket Hub (`apps/api/src/services/wsService.ts`)**: Handles `/ws?matchId=demo&since=<seq>`, replays missed balls from PostgreSQL while buffering live events, and deduplicates using `lastSentSeq`.
3. **AI Services (`apps/api/src/services/aiService.ts`)**: `AIProvider` abstraction with `GeminiAIProvider` and deterministic fallbacks. Commentary runs asynchronously post-broadcast; Ask the Match runs structured PostgreSQL queries before invoking Gemini.

## Scaling to 100,000 Concurrent Fans
The local development environment validates 50 concurrent WebSocket clients, not 100,000-user load. To scale to 100,000 concurrent fans in production:
1. **Dedicated Simulator Worker**: Extract `simulatorService` into a single leader-elected worker (using Redis distributed lock / Redlock) so horizontally scaled API pods do not run duplicate simulation loops.
2. **Stateless WebSocket Edge Tier**: Run multiple stateless API/WS pods behind an L7 load balancer (ALB/Nginx/Envoy) with Redis Pub/Sub (or Redis Streams / Kafka) fanning out each ball event once per pod.
3. **Replay Caching in Redis**: Cache the last 200 `BallWsEvent` payloads in a Redis Sorted Set (`ZRANGEBYSCORE match:demo:balls (since +inf`) so 99% of reconnects replay from Redis memory rather than hitting PostgreSQL.
4. **PostgreSQL Read Replicas & PgBouncer**: Route `GET /api/matches/:id`, `/balls`, and `/leaderboard` reads to read replicas through connection pooling.
5. **Backpressure & Slow-Client Eviction**: Monitor `ws.bufferedAmount` per socket and drop/reconnect stalled clients so slow mobile connections never exhaust pod memory.
