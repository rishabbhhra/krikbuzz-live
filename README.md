# Krikbuzz Live — Full-Stack Real-Time Cricket Match Centre with AI

Krikbuzz Live is a production-oriented real-time cricket match centre featuring an automated backend ball simulator, resilient WebSocket delivery with missed-ball replay, over-by-over fan predictions, a live leaderboard, AI-moderated fan chat, and database-grounded **Ask the Match** Q&A.

## Live Deployment

- **Live Web App (Vercel)**: https://krikbuzz-live-sooty.vercel.app
- **Live Match Centre (`demo`)**: https://krikbuzz-live-sooty.vercel.app/matches/demo
- **Live Backend API (Render)**: https://krikbuzz-live-api-vn3v.onrender.com/api/health
- **Live WebSocket**: `wss://krikbuzz-live-api-vn3v.onrender.com/ws?matchId=demo&since=0`

## Features

- **Always-Live Match Simulator (`demo`)**: Generates realistic cricket deliveries every 3 seconds in the backend, handling legal vs. illegal deliveries (wides/no-balls), wickets, strike rotation, bowler changes, innings transitions, and infinite match looping with monotonically increasing sequence numbers.
- **Resilient WebSocket Streaming (`/ws?matchId=demo&since=<seq>`)**: Replays missed deliveries from PostgreSQL in ascending order on reconnect, buffers live Redis Pub/Sub events during replay to prevent gaps or duplicates, and tracks per-client `lastSentSeq`.
- **Over Prediction Engine**: Authenticated fans predict `0-5`, `6-10`, or `11+` runs before an over starts. Predictions lock automatically on the first delivery of the over, score `10` (exact) or `3` (adjacent) points on over completion, and update the leaderboard in real time.
- **AI Ball Commentary & Ask the Match**:
  - Commentary is generated asynchronously via Google Gemini (with deterministic fallbacks) so it never blocks live score updates.
  - **Ask the Match** executes structured PostgreSQL queries first and supplies only verified facts to Gemini so statistics are never fabricated.
- **Moderated Fan Chat**: Match-specific real-time chat with sliding-window rate limiting (5 messages / 10 seconds / user) and AI + deterministic moderation returning HTTP `422` for harmful content.
- **Admin Operations Console**: Role-protected (`/admin`) controls for starting/stopping/stepping the simulator and viewing live WebSocket client counts.

## Technology Stack

- **Frontend**: Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4, Lucide Icons, Recharts
- **Backend**: Node.js, Express, TypeScript, `ws` WebSocket Server, Zod, JWT + bcryptjs
- **Database**: PostgreSQL + Prisma ORM
- **Real-Time & Caching**: Redis Pub/Sub & Sliding-Window Rate Limiting (`ioredis`, with in-process fallback)
- **AI**: Google Gemini API (`AIProvider` abstraction + deterministic fallbacks)

## Architecture Diagram

```mermaid
flowchart LR
  Sim[Ball Simulator Service] -->|Transaction| PG[(PostgreSQL / Prisma)]
  Sim -->|Publish Ball Event| Redis[(Redis Pub/Sub)]
  Sim -.->|Async Non-Blocking| AI[Gemini / Fallback AI]
  AI -->|Save Commentary| PG
  AI -->|Publish commentary_update| Redis
  Redis -->|Fan-out| WS[WebSocket Hub /ws]
  WS -->|Replay missed seq > since| PG
  WS -->|Live + Replayed Events| Clients[Next.js Web Clients]
  Clients -->|REST API + JWT| API[Express REST API]
  API -->|Queries & Writes| PG
  API -->|Rate Limit Check| Redis
```

## Documentation

- [API Documentation](docs/API.md)
- [Architecture, Data Model & Trade-Offs](docs/ARCHITECTURE.md)
- [AI Design & Evaluation Dataset](docs/AI_DESIGN.md)
- [Database Schema & ER Diagram](docs/DATABASE.md)
- [Failure Analysis](docs/FAILURE_ANALYSIS.md)
- [Technical Walkthrough](docs/WALKTHROUGH.md)
- [Final Engineering Audit](docs/FINAL_AUDIT.md)

## Quick Start (Docker Compose)

```bash
cp .env.example .env
docker compose up --build
```

- Frontend: `http://localhost:3000`
- Backend API: `http://localhost:4000`
- WebSocket: `ws://localhost:4000/ws?matchId=demo&since=0`

## Local Development Setup

1. **Install dependencies & generate Prisma client**:
   ```bash
   npm install
   npm run prisma:generate
   ```
2. **Configure environment**:
   ```bash
   cp .env.example .env
   # Update DATABASE_URL, REDIS_URL, JWT_SECRET, and optional GEMINI_API_KEY
   ```
3. **Run database migrations & seed**:
   ```bash
   npm run prisma:migrate
   npm run prisma:seed
   ```
4. **Start API and Web apps**:
   ```bash
   npm run dev
   ```

## Seed Accounts & Admin Provisioning

- **Demo Fan**: `fan@example.com` / `password123` (non-privileged fan account for evaluation)
- **Admin**: No default admin password is shipped. Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` (>= 12 chars) in `.env` before running `npm run prisma:seed`.

## Testing

```bash
# Backend unit & API integration tests
npm run test --workspace=@krikbuzz/api

# Frontend component tests
npm run test --workspace=@krikbuzz/web

# 50-client concurrent WebSocket + missed-ball replay test
npm run test:ws

# 2-instance Redis Pub/Sub WebSocket test (G1)
npm run test:g1

# Live E2E evaluator suite (requires running API + Postgres + Redis)
npm run test:e2e
```

## Feature Status

| Feature | Status | Notes |
|---|---|---|
| M1: Auth & RBAC (`FAN` / `ADMIN`) | Complete | JWT + bcrypt, server-enforced roles, fail-fast production `JWT_SECRET` check |
| M2: Live Feed & Cricket Scoring | Complete | Monotonic `seq`, legal vs. wide/no-ball overs, maidens, wickets, innings transitions |
| M3: Realtime WebSocket & Replay | Complete | `/ws?matchId=demo&since=<seq>`, race-safe replay + live-event buffering |
| M4: Over Predictions & Leaderboard | Complete | `0-5`, `6-10`, `11+` buckets, over-start lock, `10`/`3`/`0` scoring, top-3 podium |
| M5: Fan Chat, Rate Limit & Moderation | Complete | 5 msgs / 10s rate limit (`429`), AI + deterministic moderation (`422`) |
| M6: AI Commentary & Ask the Match | Complete | Non-blocking commentary, DB-grounded Q&A, 30-question eval, deterministic fallbacks |
| M7: Product Quality & Responsive UI | Complete | Dark cricket-ground UI, skeletons, empty/error states, keyboard & ARIA labels |
| G1: Multi-Instance WS via Redis Pub/Sub | Complete | `match-events` Pub/Sub + Redis simulator leader lock (`test:g1` verified) |
| G2: AI Innings Summary (3 Highlights) | Complete | Persisted `InningsSummary` + async `innings_summary` WS broadcast & UI card |

## AI Usage Log

- **Development Assistance**: AI coding assistance (Antigravity / Gemini) was used to scaffold the monorepo, Prisma schema, Express/WebSocket services, Next.js UI, automated test suites, and engineering documentation. All code was built, migrated, and verified locally via `npm run build`, unit/integration tests, 50-client WebSocket tests, and live E2E tests.
- **Runtime AI Integration**: Google Gemini (`gemini-2.0-flash` via `AIProvider` in `apps/api/src/services/aiService.ts`) powers:
  1. Async per-delivery ball commentary (post-broadcast, non-blocking).
  2. Semantic chat moderation (alongside deterministic profanity/threat filters).
  3. Natural-language phrasing for **Ask the Match** and **Innings Summary (3 Highlights)** strictly from PostgreSQL-verified facts, with deterministic fallbacks when `GEMINI_API_KEY` is unset.

## Known Limitations

- Single-node in-memory `EventEmitter` fallback activates automatically if Redis is unreachable, which works for single-instance dev but requires Redis Pub/Sub for multi-instance horizontal scaling.
- See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the full 100,000-concurrent-user scaling plan.
