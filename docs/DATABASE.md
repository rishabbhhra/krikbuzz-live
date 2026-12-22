# Database Schema & ER Diagram

## ER Diagram

```mermaid
erDiagram
  User ||--o{ Prediction : submits
  User ||--o{ ChatMessage : sends
  User ||--o{ LeaderboardEntry : ranks
  Match ||--o{ Innings : has
  Match ||--o{ Ball : records
  Match ||--o{ Prediction : hosts
  Match ||--o{ ChatMessage : hosts
  Match ||--o{ LeaderboardEntry : tracks
  Innings ||--o{ Ball : contains
  Innings ||--o{ BattingStats : tracks
  Innings ||--o{ BowlingStats : tracks
  Ball ||--o| Commentary : describes
```

## Key Constraints & Indexes
- `Ball`: `@@unique([matchId, seq])` guarantees strictly unique monotonically increasing sequence numbers per match; `@@index([matchId, seq])` accelerates `?since=<seq>` replay queries.
- `Prediction`: `@@unique([userId, matchId, innings, over])` prevents duplicate predictions at the database level.
- `LeaderboardEntry`: `@@index([matchId, totalPoints(sort: Desc), correctPredictions(sort: Desc)])` supports fast sorted leaderboard queries.
- `ChatMessage`: `@@index([matchId, createdAt(sort: Desc)])` optimizes recent chat history retrieval.
