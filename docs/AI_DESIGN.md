# AI Design & Grounding Architecture

## 1. Design Philosophy
Krikbuzz Live separates **deterministic application logic** from **generative language tasks**:
- **Deterministic Logic (Backend + PostgreSQL)**: Cricket scoring, legal-ball counting, strike rates, economies, run rates, over prediction bucketing, rate limiting, and structured stat retrieval.
- **LLM (Google Gemini via `AIProvider`)**: Natural-language phrasing for ball-by-ball commentary, semantic chat moderation, and conversational formatting of pre-verified match facts.

## 2. Provider Abstraction & Fallback
`apps/api/src/services/aiService.ts` defines an `AIProvider` interface (`isAvailable()`, `generateText(prompt, systemInstruction)`).
- `GeminiAIProvider` calls the Gemini REST API with a `3500ms` abort timeout, 1 automatic retry on transient `5xx`/network errors, and tracks latency via `aiMetrics`.
- If `GEMINI_API_KEY` is unset, times out, or fails, every AI feature seamlessly falls back to deterministic, zero-latency logic.

## 3. Non-Blocking Ball Commentary
- **Pipeline**: `simulatorService.tick()` commits the delivery to PostgreSQL and immediately publishes the `ball` event over WebSocket/Redis Pub/Sub.
- `generateBallCommentary()` executes asynchronously *after* broadcast, persists the `Commentary` row, and emits a `commentary_update` WebSocket event. AI latency never delays the live scoreboard.

## 4. Ask the Match (Anti-Hallucination Grounding)
1. `gatherGroundedMatchFacts(matchId)` runs structured PostgreSQL queries for total runs, wickets, overs, legal deliveries, run rate, target, required run rate, top scorer, highest strike-rate batter, top bowler, current partnership, and last completed over ball-by-ball summary.
2. Only this verified JSON object is passed to Gemini with strict system instructions prohibiting stat invention.
3. Out-of-scope or hallucination-bait queries (weather, ticket prices, salaries, future winners, career stats, crowd attendance) are explicitly refused as unavailable in the stored match database.

## 5. Chat Moderation
- `moderateChatMessage()` runs a fast deterministic filter for severe threats/profanity/slurs first, then optionally consults Gemini to allow normal cricket banter while blocking abusive/harmful messages with HTTP `422`.

## 6. Evaluation Methodology
- `docs/AI_EVAL_DATASET.json` contains **30 evaluation questions** across 5 categories (`normal`, `edge`, `unavailable`, `hallucination_bait`, `ambiguous`).
- `apps/api/src/__tests__/aiEval.test.ts` executes all 30 cases plus moderation and provider-timeout fallback tests (`34/34` passing).
