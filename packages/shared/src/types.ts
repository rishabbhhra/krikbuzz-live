export type UserRole = 'FAN' | 'ADMIN';

export type PredictionBucket = '0-5' | '6-10' | '11+';

export type ExtraType = 'NONE' | 'WIDE' | 'NO_BALL' | 'BYE' | 'LEG_BYE';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  username?: string | null;
  avatarUrl?: string | null;
  notifyOverLocks?: boolean;
  notifyInningsSummary?: boolean;
  notifyRankChanges?: boolean;
  role: UserRole;
  createdAt?: string;
}

export interface AccountAchievementDTO {
  id: string;
  title: string;
  description: string;
  unlocked: boolean;
  progressLabel: string;
}

export interface AccountPredictionDTO extends PredictionDTO {
  matchTitle: string;
  teamAShort: string;
  teamBShort: string;
}

export interface AccountSummaryDTO {
  user: AuthUser;
  stats: {
    totalPoints: number;
    totalPredictions: number;
    scoredPredictions: number;
    exactPredictions: number;
    closePredictions: number;
    accuracy: number;
    currentRank: number | null;
    totalRankedUsers: number;
    chatMessagesCount: number;
  };
  predictions: AccountPredictionDTO[];
  achievements: AccountAchievementDTO[];
}

export interface BattingStatDTO {
  id: string;
  playerName: string;
  battingOrder: number;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  strikeRate: number;
  isOut: boolean;
  dismissalText: string | null;
  isOnStrike: boolean;
  isAtCrease: boolean;
}

export interface BowlingStatDTO {
  id: string;
  playerName: string;
  overs: number;
  ballsInOver: number;
  maidens: number;
  runsConceded: number;
  wickets: number;
  economy: number;
  isCurrentBowler: boolean;
}

export interface BallDTO {
  id: string;
  seq: number;
  matchId: string;
  inningsNumber: number;
  overNumber: number;
  ballNumber: number; // legal ball within over (1..6), or current ball count for extras
  runs: number;       // runs off bat
  extras: number;     // extra runs
  totalRuns: number;  // runs + extras
  extraType: ExtraType;
  isWicket: boolean;
  wicketType: string | null;
  dismissedBatter: string | null;
  isLegal: boolean;
  isFour: boolean;
  isSix: boolean;
  batterName: string;
  nonStrikerName: string;
  bowlerName: string;
  createdAt: string;
}

export interface ScoreSnapshotDTO {
  matchId: string;
  inningsNumber: number;
  battingTeam: string;
  bowlingTeam: string;
  totalRuns: number;
  wickets: number;
  overs: number;
  ballsInOver: number;
  oversDisplay: string;
  runRate: number;
  requiredRunRate: number | null;
  target: number | null;
  maxOvers: number;
  status: string;
}

export interface CommentaryDTO {
  id: string;
  ballId: string;
  seq: number;
  text: string;
  source: 'GEMINI' | 'FALLBACK';
  createdAt: string;
}

export interface BallWsEvent {
  type: 'ball';
  seq: number;
  matchId: string;
  ball: BallDTO;
  score: ScoreSnapshotDTO;
  commentary: CommentaryDTO | null;
  battingStats?: BattingStatDTO[];
  bowlingStats?: BowlingStatDTO[];
}

export interface CommentaryWsEvent {
  type: 'commentary_update';
  seq: number;
  matchId: string;
  ballId: string;
  commentary: CommentaryDTO;
}

export interface ChatWsEvent {
  type: 'chat';
  matchId: string;
  message: ChatMessageDTO;
}

export interface LeaderboardWsEvent {
  type: 'leaderboard';
  matchId: string;
  entries: LeaderboardEntryDTO[];
}

export interface InningsSummaryDTO {
  id: string;
  matchId: string;
  inningsNumber: number;
  battingTeam: string;
  bowlingTeam: string;
  totalRuns: number;
  wickets: number;
  oversDisplay: string;
  summaryText: string;
  highlights: string[];
  source: 'GEMINI' | 'FALLBACK';
  createdAt: string;
}

export interface InningsSummaryWsEvent {
  type: 'innings_summary';
  matchId: string;
  summary: InningsSummaryDTO;
}

export type WsOutboundEvent =
  | BallWsEvent
  | CommentaryWsEvent
  | ChatWsEvent
  | LeaderboardWsEvent
  | InningsSummaryWsEvent
  | { type: 'connected'; matchId: string; replayedCount: number; latestSeq: number }
  | { type: 'pong'; ts: number };

export interface ChatMessageDTO {
  id: string;
  matchId: string;
  userId: string;
  userName: string;
  userRole: UserRole;
  text: string;
  createdAt: string;
}

export interface PredictionDTO {
  id: string;
  matchId: string;
  userId: string;
  innings: number;
  over: number;
  bucket: PredictionBucket;
  status: 'PENDING' | 'LOCKED' | 'SCORED';
  actualRuns: number | null;
  actualBucket: PredictionBucket | null;
  pointsAwarded: number;
  createdAt: string;
}

export interface LeaderboardEntryDTO {
  rank: number;
  userId: string;
  userName: string;
  totalPoints: number;
  correctPredictions: number;
  totalPredictions: number;
  accuracy: number;
}

export interface MatchSummaryDTO {
  id: string;
  title: string;
  tournament: string;
  venue: string;
  teamA: string;
  teamAShort: string;
  teamB: string;
  teamBShort: string;
  status: string;
  currentInnings: number;
  maxOvers: number;
  score: ScoreSnapshotDTO;
}
