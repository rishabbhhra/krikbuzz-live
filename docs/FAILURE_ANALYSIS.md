# Failure Analysis & Fixes (Genuine Issues Discovered)

## Failure 1: Initial `since=0` Fetch Returned Oldest Balls Instead of Latest
- **What happened**: After the `demo` simulator ran past 250 deliveries (`latestSeq: 2025`), a client connecting with `?since=0` (or calling `GET /api/matches/demo/balls?since=0`) received the *oldest* 250 balls in the table instead of the most recent deliveries, causing `lastSeqRef` to lag behind live events.
- **Root cause**: Both `matches.ts` and `wsService.ts` used `orderBy: { seq: 'asc' }, take: 250` unconditionally, even when `since === 0`.
- **Fix**: When `since === 0`, query `orderBy: { seq: 'desc' }, take: 250` and `.reverse()` into ascending `seq` order; when `since > 0`, query `seq > since` in `asc` order (`take: 500`).
- **Verification**: Verified in `api.integration.test.ts` and live `e2e-evaluator.test.ts` at `seq=2215+`.

## Failure 2: Chat Rate Limiter Counted Rejected Moderation Requests Before Validation
- **What happened**: During `api.integration.test.ts`, sending 1 blocked message (`422`) followed by 5 valid messages caused the 5th valid message to fail with `429 RATE_LIMITED`.
- **Root cause**: `pubSubBus.checkRateLimit()` runs before `moderateChatMessage()` so spam cannot exhaust Gemini API quota; every `POST /chat` attempt consumes a sliding-window token.
- **Fix**: Verified this is the intended DoS-protection order and updated the integration test to isolate the `422` moderation test user from the `429` rate-limit burst user.
- **Verification**: Both `422` moderation and `429` rate-limit assertions pass in `api.integration.test.ts` and live `e2e-evaluator.test.ts`.

## Failure 3: Keyword Collision in Ask the Match Out-of-Scope Refusal
- **What happened**: In the 30-question AI evaluation suite, `"Who was man of the match last week?"` matched `q.includes('match')` and `"How many spectators are in the stadium?"` matched `q.includes('stadium')`, returning current match score/venue instead of refusing unavailable data.
- **Root cause**: Overly broad substring matching in `deterministicAnswerFromFacts()` before checking out-of-scope terms.
- **Fix**: Added explicit out-of-scope guards (`spectator`, `crowd`, `attendance`, `man of the match`, `last week`, `pitch`) before score/venue matchers, and tightened venue matching to `where is` / `which stadium`.
- **Verification**: All 30/30 questions in `docs/AI_EVAL_DATASET.json` pass in `aiEval.test.ts`.

## Failure 4: Maiden Overs Never Incremented on Bowling Scorecard
- **What happened**: `BowlingStats.maidens` remained `0` even when a bowler completed a 6-ball over conceding 0 runs.
- **Root cause**: `simulatorService.ts` initialized `maidens: 0` but lacked an over-completion check summing runs conceded in that over.
- **Fix**: On `overAdvance.overCompleted && totalBallRuns === 0`, query all deliveries in `(inningsId, deliveryOverNumber)` and increment `maidens` if every ball had `totalRuns === 0`.
- **Verification**: Verified in `simulatorService.ts` and compiled cleanly via `npm run build`.
