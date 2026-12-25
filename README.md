# Krikbuzz Live — Full-Stack Real-Time Cricket Match Centre with AI

**Krikbuzz Live** is a full-stack real-time cricket matchday platform featuring an automated backend ball simulator, sequence-numbered WebSocket streaming with missed-ball replay, server-validated over predictions, a live leaderboard, AI-moderated fan chat, database-grounded **Ask the Match** Q&A, and an authenticated **My Account** hub.

---

## Live Deployment

| Surface | URL |
|---|---|
| **Web App (Vercel)** | https://krikbuzz-live-sooty.vercel.app |
| **Live Match Centre (`demo`)** | https://krikbuzz-live-sooty.vercel.app/matches/demo |
| **Leaderboard** | https://krikbuzz-live-sooty.vercel.app/leaderboard |
| **Backend API Health (Render)** | https://krikbuzz-live-api-vn3v.onrender.com/api/health |
| **WebSocket Stream** | `wss://krikbuzz-live-api-vn3v.onrender.com/ws?matchId=demo&since=0` |

> **Demo Match Transparency**: The `demo` fixture (India vs Australia) is an always-live simulated T20 match driven by an isolated backend simulator (`SIMULATOR_INTERVAL_MS=3000`). Every delivery is persisted in PostgreSQL before broadcast.

---

## Core Capabilities

- **Always-Live Ball Simulator (`demo`)**: Generates realistic cricket deliveries in the backend with monotonically increasing `seq` numbers, legal vs. illegal deliveries (wides/no-balls), wickets, strike rotation, bowler changes, innings transitions, and continuous looping. Guarded by a Redis leader lock so scaled instances never duplicate ticks.
- **Resilient WebSocket Delivery (`/ws?matchId=demo&since=<seq>`)**: On reconnect, replays all missed deliveries (`seq > since`) from PostgreSQL in ascending order while buffering live Redis Pub/Sub events, then transitions seamlessly to live delivery without gaps or duplicates.
- **Over Prediction Engine & Live Leaderboard**: Authenticated fans predict `0-5`, `6-10`, or `11+` total runs before an over starts. Picks lock on the first delivery of the over, score `10` pts (exact bucket) or `3` pts (adjacent bucket) when the over completes, and update standings in real time. Ties break by exact calls, fewer overs attempted, and earliest timestamp.
- **Grounded AI Features**:
  - **Async Ball Commentary & Innings Summaries**: Generated post-broadcast via Google Gemini (`AIProvider` abstraction) with deterministic fallbacks when `GEMINI_API_KEY` is unavailable, ensuring zero delay on live score updates.
  - **Ask the Match**: Executes structured PostgreSQL queries first and supplies only verified match statistics to Gemini—refusing gracefully when requested data is unavailable.
- **Moderated Fan Chat**: Match-specific real-time chat enforcing a sliding-window rate limit (`5` messages / `10` seconds / user → HTTP `429`) and AI + deterministic abuse moderation (HTTP `422`).
- **My Account & Matchday Platform**:
  - `/account`: Auth-protected hub with real PostgreSQL stats, prediction history, 6 activity-derived achievements, profile/username/avatar editing, notification preferences, and password management.
  - `/how-it-works`, `/faq`, `/support`, `/about`: Platform guide, searchable FAQ accordion, live `/api/health` status check with PostgreSQL-backed support tickets, and architecture overview.
  - `/admin`: Role-protected (`ADMIN`) simulator controls and connected-client telemetry.

---

## Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4, Lucide Icons, Recharts |
| **Backend** | Node.js, Express, TypeScript, `ws` WebSocket Server, Zod, JWT, `bcryptjs` |
| **Database** | PostgreSQL + Prisma ORM |
| **Real-Time & Rate Limiting** | Redis Pub/Sub & Sorted-Set sliding-window rate limiting (`ioredis`, with single-node fallback) |
| **AI** | Google Gemini API (`gemini-2.0-flash` via `AIProvider`) + deterministic fallbacks |

---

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

---

## Project Structure

```text
krikbuzz-live/
├── apps/
│   ├── api/                 # Express REST API, WebSocket hub, simulator, AI services, tests
│   └── web/                 # Next.js 15 App Router frontend & Vitest component tests
├── packages/
│   └── shared/              # Shared TypeScript DTOs, Zod schemas, cricket scoring helpers
├── prisma/
│   ├── schema.prisma        # Normalized PostgreSQL data model
│   ├── migrations/          # Versioned Prisma SQL migrations
│   └── seed.ts              # Demo match & user seed script
├── tests/                   # 50-client WS concurrency, 2-instance Redis (G1), and E2E scripts
├── docs/                    # Architecture, API, AI design, database ER, failure & audit docs
├── docker-compose.yml       # Local Postgres + Redis + API + Web stack
├── render.yaml              # Render Blueprint (API + Postgres + Redis)
└── .env.example             # Environment variable template
```

---

## Local Setup & Running

### Option 1: Docker Compose

```bash
cp .env.example .env
# Set JWT_SECRET (>= 32 chars) and optional ADMIN_EMAIL / ADMIN_PASSWORD / GEMINI_API_KEY
docker compose up --build
```

- Web App: `http://localhost:3000`
- Backend API: `http://localhost:4000`
- WebSocket: `ws://localhost:4000/ws?matchId=demo&since=0`

### Option 2: Local Node.js Development

1. **Install dependencies & generate Prisma Client**:
   ```bash
   npm install
   npm run prisma:generate
   ```
2. **Configure environment variables**:
   ```bash
   cp .env.example .env
   ```
3. **Apply database migrations & seed**:
   ```bash
   npm run prisma:migrate
   npm run prisma:seed
   ```
4. **Start API and Web servers**:
   ```bash
   npm run dev
   ```

---

## Environment Variables

See [`.env.example`](.env.example) for the complete template:

| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` | Yes | PostgreSQL connection string |
| `REDIS_URL` | Recommended | Redis connection string (falls back to in-process `EventEmitter` in single-node dev) |
| `JWT_SECRET` | Yes | Secret for signing JWTs (must be set in production; fail-fast check enforced) |
| `JWT_EXPIRES_IN` | No | Token expiry duration (default `7d`) |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | For Admin seed | Explicit admin credentials (>= 12 chars) used by `prisma/seed.ts`; no weak defaults shipped |
| `GEMINI_API_KEY` | Optional | Google Gemini API key; deterministic fallbacks activate when unset |
| `GEMINI_MODEL` | No | Gemini model name (default `gemini-2.0-flash`) |
| `PORT` / `CORS_ORIGIN` | Yes (API) | API port (`4000`) and allowed frontend origin(s) |
| `SIMULATOR_INTERVAL_MS` / `SIMULATOR_AUTO_START` | No | Simulator tick interval (`3000` ms) and auto-start flag (`true`) |
| `NEXT_PUBLIC_API_URL` / `NEXT_PUBLIC_WS_URL` | Yes (Web) | Public backend HTTP and WebSocket URLs |

---

## Test Logins & Role Provisioning

- **Demo Fan Account**: `fan@example.com` / `password123` (seeded `FAN` role for evaluation)
- **Admin Account**: No default admin password is committed or shipped. Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env` before running `npm run prisma:seed`.

---

## API & WebSocket Quick Reference

Full request/response contracts are documented in [docs/API.md](docs/API.md).

- `GET /api/health` — Service health (`{ "status": "ok" }`)
- `POST /api/auth/signup` · `POST /api/auth/login` · `GET /api/auth/me`
- `GET /api/account/summary` · `PATCH /api/account/profile` · `PATCH /api/account/preferences` · `POST /api/account/password`
- `GET /api/matches` · `GET /api/matches/:id` · `GET /api/matches/:id/balls?since=<seq>`
- `POST /api/matches/:id/predictions` · `GET /api/matches/:id/leaderboard`
- `POST /api/matches/:id/chat` · `POST /api/matches/:id/ask` · `POST /api/matches/:id/simulate` (`ADMIN`)
- `POST /api/support` — Persist support ticket
- `WS /ws?matchId=demo&since=<seq>` — Streams `connected`, `ball`, `commentary_update`, `chat`, `leaderboard`, and `innings_summary` events

---

## Testing

```bash
# Backend unit, AI evaluation (35 cases), and REST integration tests (50 tests)
npm run test --workspace=@krikbuzz/api

# Frontend component tests (2 tests)
npm run test --workspace=@krikbuzz/web

# 50-client concurrent WebSocket + missed-ball replay verification
npm run test:ws

# 2-instance Redis Pub/Sub WebSocket fan-out verification (G1)
npm run test:g1

# End-to-end evaluator suite (requires running API + PostgreSQL + Redis)
npm run test:e2e
```

---

## Feature Status

| Requirement | Status | Verification |
|---|---|---|
| **M1: Auth & RBAC (`FAN` / `ADMIN`)** | Complete | JWT + `bcrypt`, server-enforced roles, verified in `api.integration.test.ts` |
| **M2: Live Feed & Cricket Scoring** | Complete | Monotonic `seq`, legal vs. wide/no-ball overs, scorecards, verified in `cricketEngine.test.ts` (`9/9`) |
| **M3: Realtime WebSocket & Replay** | Complete | `/ws?matchId=demo&since=<seq>`, race-safe replay, verified with 50 concurrent clients (`205ms`) |
| **M4: Predictions & Leaderboard** | Complete | `0-5`, `6-10`, `11+` buckets, over-start lock, `10`/`3`/`0` scoring, tie-breakers |
| **M5: Fan Chat, Rate Limit & Moderation** | Complete | 5 msgs / 10s (`429`), AI + deterministic moderation (`422`), verified in `api.integration.test.ts` |
| **M6: AI Commentary & Ask the Match** | Complete | Non-blocking commentary, DB-grounded Q&A, `35/35` eval cases in `aiEval.test.ts` |
| **M7: Product Quality & Responsive UI** | Complete | Stadium at Night UI, loading/empty/error states, keyboard/ARIA accessibility, `/account`, `/faq`, `/support` |
| **G1: Multi-Instance WS via Redis Pub/Sub** | Complete | `match-events` Pub/Sub + Redis simulator leader lock, verified in `ws-two-instances.test.ts` |
| **G2: AI Innings Summary (3 Highlights)** | Complete | Persisted `InningsSummary` + async `innings_summary` WS broadcast & UI card |

---

## AI Usage Log

- **Development Assistance**: AI coding assistance (Antigravity / Gemini) was used to scaffold and iterate on the monorepo, Prisma schema, Express/WebSocket services, Next.js UI, automated test suites, and engineering documentation. All builds, migrations, unit/integration suites, and WebSocket concurrency tests were executed and verified directly.
- **Runtime AI Integration**: Google Gemini (`gemini-2.0-flash` via `AIProvider` in `apps/api/src/services/aiService.ts`) powers:
  1. Asynchronous per-delivery commentary (post-broadcast, non-blocking).
  2. Semantic fan-chat moderation paired with deterministic profanity/threat filters.
  3. Natural-language phrasing for **Ask the Match** and **Innings Summary (3 Highlights)** strictly from PostgreSQL-verified facts, with deterministic fallbacks when `GEMINI_API_KEY` is unset.

---

## Documentation & Known Limitations

- [Architecture, Data Model & Trade-Offs](docs/ARCHITECTURE.md)
- [API Reference](docs/API.md)
- [AI Design & 30+ Question Evaluation](docs/AI_DESIGN.md)
- [Database Schema & ER Diagram](docs/DATABASE.md)
- [Failure Analysis](docs/FAILURE_ANALYSIS.md)
- [Technical Walkthrough](docs/WALKTHROUGH.md)
- [Final Engineering Audit](docs/FINAL_AUDIT.md)

**Known Limitations**:
- Single-node in-memory `EventEmitter` fallback activates when Redis is unreachable; multi-instance horizontal scaling requires Redis Pub/Sub.
- Local tests validate 50 concurrent WebSocket clients, not 100,000-user production load; see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the 100,000-concurrent-user scaling plan.
