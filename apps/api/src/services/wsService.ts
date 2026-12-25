import { Server as HttpServer } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import { URL } from 'url';
import {
  BallWsEvent,
  CommentaryWsEvent,
  ChatWsEvent,
  InningsSummaryWsEvent,
  LeaderboardWsEvent,
  WsOutboundEvent,
} from '@krikbuzz/shared';
import { prisma } from '../lib/prisma.js';
import { pubSubBus } from '../lib/redis.js';

interface ClientMeta {
  ws: WebSocket;
  matchId: string;
  lastSentSeq: number;
  replaying: boolean;
  bufferedLiveEvents: BallWsEvent[];
}

class MatchWebSocketHub {
  private wss: WebSocketServer | null = null;
  private clients = new Set<ClientMeta>();
  private unsubscribes: Array<() => void> = [];

  async attach(server: HttpServer): Promise<void> {
    this.wss = new WebSocketServer({ server, path: '/ws' });

    const unsub = await pubSubBus.subscribe('match-events', (rawPayload) => {
      try {
        const event = JSON.parse(rawPayload) as WsOutboundEvent & { matchId?: string };
        if (!event.matchId) return;
        this.fanOutLocal(event.matchId, event);
      } catch (err) {
        console.error('[WS] Failed to parse PubSub payload:', err);
      }
    });
    this.unsubscribes.push(unsub);

    this.wss.on('connection', async (ws, req) => {
      try {
        const parsedUrl = new URL(req.url || '/ws', 'http://localhost');
        const matchId = parsedUrl.searchParams.get('matchId') || 'demo';
        const sinceParam = parsedUrl.searchParams.get('since');
        const sinceSeq = sinceParam !== null ? Math.max(0, Number.parseInt(sinceParam, 10) || 0) : null;

        const meta: ClientMeta = {
          ws,
          matchId,
          lastSentSeq: sinceSeq ?? 0,
          replaying: true,
          bufferedLiveEvents: [],
        };

        this.clients.add(meta);

        ws.on('close', () => {
          this.clients.delete(meta);
        });

        ws.on('error', () => {
          this.clients.delete(meta);
        });

        ws.on('message', (data) => {
          try {
            const msg = JSON.parse(data.toString()) as { type?: string };
            if (msg.type === 'ping') {
              this.sendSafe(ws, { type: 'pong', ts: Date.now() });
            }
          } catch {
            // ignore malformed client messages
          }
        });

        // Replay missed deliveries from PostgreSQL in ascending sequence order
        let replayedCount = 0;
        let latestSeq = sinceSeq ?? 0;

        if (sinceSeq !== null) {
          const missedBalls =
            sinceSeq === 0
              ? (
                  await prisma.ball.findMany({
                    where: { matchId },
                    include: { commentary: true, innings: true },
                    orderBy: { seq: 'desc' },
                    take: 250,
                  })
                ).reverse()
              : await prisma.ball.findMany({
                  where: {
                    matchId,
                    seq: { gt: sinceSeq },
                  },
                  include: {
                    commentary: true,
                    innings: true,
                  },
                  orderBy: { seq: 'asc' },
                  take: 500,
                });

          const match = await prisma.match.findUnique({ where: { id: matchId } });

          for (const b of missedBalls) {
            if (b.seq <= meta.lastSentSeq) continue;

            const totalOvers = b.innings.overs + b.innings.ballsInOver / 6;
            const runRate = totalOvers > 0 ? Number((b.innings.totalRuns / totalOvers).toFixed(2)) : 0;

            const event: BallWsEvent = {
              type: 'ball',
              seq: b.seq,
              matchId,
              ball: {
                id: b.id,
                seq: b.seq,
                matchId: b.matchId,
                inningsNumber: b.inningsNumber,
                overNumber: b.overNumber,
                ballNumber: b.ballNumber,
                runs: b.runs,
                extras: b.extras,
                totalRuns: b.totalRuns,
                extraType: b.extraType,
                isWicket: b.isWicket,
                wicketType: b.wicketType,
                dismissedBatter: b.dismissedBatter,
                isLegal: b.isLegal,
                isFour: b.isFour,
                isSix: b.isSix,
                batterName: b.batterName,
                nonStrikerName: b.nonStrikerName,
                bowlerName: b.bowlerName,
                createdAt: b.createdAt.toISOString(),
              },
              score: {
                matchId,
                inningsNumber: b.inningsNumber,
                battingTeam: b.innings.battingTeam,
                bowlingTeam: b.innings.bowlingTeam,
                totalRuns: b.innings.totalRuns,
                wickets: b.innings.wickets,
                overs: b.innings.overs,
                ballsInOver: b.innings.ballsInOver,
                oversDisplay: `${b.innings.overs}.${b.innings.ballsInOver}`,
                runRate,
                requiredRunRate: null,
                target: b.innings.target,
                maxOvers: match?.maxOvers ?? 20,
                status: match?.status ?? 'LIVE',
              },
              commentary: b.commentary
                ? {
                    id: b.commentary.id,
                    ballId: b.commentary.ballId,
                    seq: b.commentary.seq,
                    text: b.commentary.text,
                    source: b.commentary.source,
                    createdAt: b.commentary.createdAt.toISOString(),
                  }
                : null,
            };

            this.sendSafe(ws, event);
            meta.lastSentSeq = b.seq;
            latestSeq = b.seq;
            replayedCount += 1;
          }
        }

        // Flush any live events that arrived during DB replay without duplicates
        meta.replaying = false;
        meta.bufferedLiveEvents.sort((a, b) => a.seq - b.seq);
        for (const buffered of meta.bufferedLiveEvents) {
          if (buffered.seq > meta.lastSentSeq) {
            this.sendSafe(ws, buffered);
            meta.lastSentSeq = buffered.seq;
            latestSeq = buffered.seq;
          }
        }
        meta.bufferedLiveEvents = [];

        this.sendSafe(ws, {
          type: 'connected',
          matchId,
          replayedCount,
          latestSeq,
        });
      } catch (err) {
        console.error('[WS] Connection setup error:', err);
        ws.close();
      }
    });
  }

  private fanOutLocal(matchId: string, event: WsOutboundEvent): void {
    for (const client of this.clients) {
      if (client.matchId !== matchId) continue;
      if (client.ws.readyState !== WebSocket.OPEN) continue;

      if (event.type === 'ball') {
        if (client.replaying) {
          client.bufferedLiveEvents.push(event);
          continue;
        }
        if (event.seq <= client.lastSentSeq) {
          continue; // Duplicate prevention
        }
        client.lastSentSeq = event.seq;
      }

      this.sendSafe(client.ws, event);
    }
  }

  private sendSafe(ws: WebSocket, payload: WsOutboundEvent): void {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  }

  async publishBall(event: BallWsEvent): Promise<void> {
    await pubSubBus.publish('match-events', event);
  }

  async publishCommentary(event: CommentaryWsEvent): Promise<void> {
    await pubSubBus.publish('match-events', event);
  }

  async publishChat(event: ChatWsEvent): Promise<void> {
    await pubSubBus.publish('match-events', event);
  }

  async publishLeaderboard(event: LeaderboardWsEvent): Promise<void> {
    await pubSubBus.publish('match-events', event);
  }

  async publishInningsSummary(event: InningsSummaryWsEvent): Promise<void> {
    await pubSubBus.publish('match-events', event);
  }

  getConnectedClientCount(matchId?: string): number {
    if (!matchId) return this.clients.size;
    let count = 0;
    for (const c of this.clients) {
      if (c.matchId === matchId && c.ws.readyState === WebSocket.OPEN) {
        count += 1;
      }
    }
    return count;
  }

  async close(): Promise<void> {
    for (const unsub of this.unsubscribes) {
      unsub();
    }
    this.unsubscribes = [];
    for (const c of this.clients) {
      c.ws.close();
    }
    this.clients.clear();
    if (this.wss) {
      await new Promise<void>((resolve) => this.wss?.close(() => resolve()));
      this.wss = null;
    }
  }
}

export const wsHub = new MatchWebSocketHub();
