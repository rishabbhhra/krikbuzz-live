# Krikbuzz Live — API Documentation

Base URL: `http://localhost:4000`

## Health
- `GET /api/health` → `200 OK` `{ "status": "ok" }`

## Authentication
- `POST /api/auth/signup` — Body: `{ email, password, name }` → `201` `{ token, user }`
- `POST /api/auth/login` — Body: `{ email, password }` → `200` `{ token, user }`
- `GET /api/auth/me` — Header: `Authorization: Bearer <token>` → `200` `{ user }`

## Matches & Deliveries
- `GET /api/matches` → `200` `{ matches: [...] }`
- `GET /api/matches/:id` → `200` `{ match, score, battingStats, bowlingStats }`
- `GET /api/matches/:id/balls?since=<seq>` → `200` `{ balls: [...] }` (ascending `seq` order)

## Predictions & Leaderboard
- `POST /api/matches/:id/predictions` (Auth required)
  - Body: `{ innings: 1, over: 5, bucket: "6-10" }` (Allowed buckets: `"0-5"`, `"6-10"`, `"11+"`)
  - Returns `201` `{ prediction }`
  - Returns `400` if over is locked/started/completed, `409` if duplicate prediction
- `GET /api/matches/:id/predictions/me` (Auth required) → `200` `{ predictions: [...] }`
- `GET /api/matches/:id/leaderboard` → `200` `{ leaderboard: [...] }`

## Fan Chat
- `GET /api/matches/:id/chat` → `200` `{ messages: [...] }`
- `POST /api/matches/:id/chat` (Auth required)
  - Body: `{ text: "What a fantastic six!" }`
  - Rate limit: 5 messages per 10 seconds per user (`429 RATE_LIMITED`)
  - AI + deterministic moderation (`422 MODERATION_BLOCKED` for abusive/harmful text)

## Ask the Match
- `POST /api/matches/:id/ask`
  - Body: `{ question: "Who is the top scorer?" }`
  - Returns `200` `{ answer, groundedFacts }`

## Admin Controls
- `POST /api/matches/:id/simulate` (Admin JWT required, returns `403` for Fan)
  - Body: `{ action: "start" | "stop" | "tick" }`
- `GET /api/matches/:id/admin/stats` (Admin JWT required)

## WebSocket Endpoint
- `ws://localhost:4000/ws?matchId=demo&since=<seq>`
  - Emits `{ type: "ball", seq, matchId, ball, score, commentary }`
  - Emits `{ type: "commentary_update", seq, matchId, ballId, commentary }`
  - Emits `{ type: "chat", matchId, message }`
  - Emits `{ type: "leaderboard", matchId, entries }`
  - Emits `{ type: "connected", matchId, replayedCount, latestSeq }`
