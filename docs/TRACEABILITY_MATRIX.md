# Krikbuzz Live — Requirement Traceability Matrix (Phase 2 Audit)

| Requirement | Existing Implementation | Actual Verification | Missing / Fixed Work | Priority |
|---|---|---|---|---|
| Always-live `demo` match & 3s simulator | `simulatorService.ts` singleton `setInterval` | Verified `latestSeq: 2025` running locally | Add Redis leader lock for multi-instance safety; fix maiden over calculation | P0 |
| Legal vs illegal deliveries (wides/no-balls) | `cricketEngine.ts` `advanceOverCount()` | Verified in unit tests & live DB | Verified accurate | P0 |
| Innings transitions & infinite loop | `simulatorService.ts` `simulateSingleBall()` | Verified innings 2 & target=204 live | Verified accurate | P0 |
| WebSocket `/ws?matchId=demo&since=<seq>` | `wsService.ts` with `ws` + Redis Pub/Sub | Verified 50-client test | Fix `since=0` initial fetch cap (use latest 250 balls instead of oldest 200/250) | P0 |
| Missed-ball replay & duplicate prevention | `wsService.ts` `replaying` buffer + `lastSentSeq` | Verified in `ws-concurrency.test.ts` | Add E2E live-server disconnect/reconnect test | P0 |
| Over prediction locking & scoring (10/3/0) | `predictionService.ts` + Prisma unique constraint | Verified in API integration tests | Handle Prisma `P2002` race condition cleanly; test concurrent submissions & extras in over | P0 |
| Live Leaderboard with top-3 podium | `LeaderboardPanel.tsx` + `getLeaderboard()` | Verified in component tests | Add E2E verification with scored predictions | P1 |
| Fan Chat + 5/10s rate limit + HTTP 422 mod | `matches.ts` + `pubSubBus.checkRateLimit` + `aiService.ts` | Verified in API integration tests | Add false-positive & timeout moderation tests | P1 |
| Non-blocking AI ball commentary | `aiService.ts` + async `.then()` in simulator | Verified in live API response | Add retry/timeout + latency measurement | P1 |
| Grounded Ask the Match | `aiService.ts` `gatherGroundedMatchFacts()` | Verified in unit & API tests | Add highest SR batter, legal deliveries count, previous over breakdown, and 30-question eval suite | P0 |
| Auth (JWT, bcrypt, FAN/ADMIN RBAC) | `auth.ts` + `middleware/auth.ts` | Verified in API integration tests | Add 1-click Demo Fan fill on `/login` for evaluators | P1 |
| Admin Console (`/admin`) | `apps/web/src/app/admin/page.tsx` | Built & type-checked | Verify RBAC & simulator controls | P1 |
| Engineering Docs & Failure Analysis | `README.md`, `docs/*.md` | Initial docs created | Add `AI_DESIGN.md`, `FAILURE_ANALYSIS.md`, expanded `WALKTHROUGH.md`, evaluation report | P1 |
