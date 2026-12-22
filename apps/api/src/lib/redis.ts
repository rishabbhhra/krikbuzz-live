import { Redis } from 'ioredis';
import { EventEmitter } from 'events';
import { env } from '../config/env.js';

/**
 * Redis Pub/Sub & Rate-Limit wrapper with graceful local EventEmitter fallback
 * when Redis is not reachable in local/test environments.
 */
class PubSubBus {
  private pub: Redis | null = null;
  private sub: Redis | null = null;
  private kv: Redis | null = null;
  private localEmitter = new EventEmitter();
  private redisReady = false;
  private memoryRateLimits = new Map<string, number[]>();

  async init(): Promise<void> {
    if (process.env.NODE_ENV === 'test' || process.env.DISABLE_REDIS === 'true') {
      return;
    }

    try {
      this.pub = new Redis(env.redisUrl, {
        maxRetriesPerRequest: 1,
        retryStrategy: () => null,
        lazyConnect: true,
      });
      this.sub = new Redis(env.redisUrl, {
        maxRetriesPerRequest: 1,
        retryStrategy: () => null,
        lazyConnect: true,
      });
      this.kv = new Redis(env.redisUrl, {
        maxRetriesPerRequest: 1,
        retryStrategy: () => null,
        lazyConnect: true,
      });

      this.pub.on('error', () => {});
      this.sub.on('error', () => {});
      this.kv.on('error', () => {});

      await Promise.all([this.pub.connect(), this.sub.connect(), this.kv.connect()]);
      this.redisReady = true;

      this.sub.on('message', (channel: string, message: string) => {
        this.localEmitter.emit(channel, message);
      });
      console.log('[Redis] Connected for Pub/Sub and rate limiting.');
    } catch {
      this.redisReady = false;
      this.pub?.disconnect();
      this.sub?.disconnect();
      this.kv?.disconnect();
      this.pub = null;
      this.sub = null;
      this.kv = null;
      console.warn('[Redis] Unavailable — using in-process EventEmitter fallback.');
    }
  }

  isConnected(): boolean {
    return this.redisReady;
  }

  /**
   * Acquires a short-lived distributed lock so only one API instance
   * executes a scheduled simulator tick when horizontally scaled.
   */
  async acquireLeaderLock(key: string, ttlMs: number): Promise<boolean> {
    if (!this.redisReady || !this.kv) {
      return true;
    }
    const res = await this.kv.set(key, `${process.pid}`, 'PX', ttlMs, 'NX');
    return res === 'OK';
  }

  async subscribe(channel: string, handler: (payload: string) => void): Promise<() => void> {
    this.localEmitter.on(channel, handler);
    if (this.redisReady && this.sub) {
      await this.sub.subscribe(channel);
    }
    return () => {
      this.localEmitter.off(channel, handler);
    };
  }

  async publish(channel: string, payload: unknown): Promise<void> {
    const serialized = JSON.stringify(payload);
    if (this.redisReady && this.pub) {
      await this.pub.publish(channel, serialized);
    } else {
      this.localEmitter.emit(channel, serialized);
    }
  }

  /**
   * Sliding-window rate limit check.
   * Returns { allowed: boolean, remaining: number, retryAfterSec: number }.
   */
  async checkRateLimit(key: string, maxRequests: number, windowMs: number): Promise<{
    allowed: boolean;
    remaining: number;
    retryAfterSec: number;
  }> {
    const now = Date.now();
    if (this.redisReady && this.kv) {
      const redisKey = `rl:${key}`;
      const windowStart = now - windowMs;
      const multi = this.kv.multi();
      multi.zremrangebyscore(redisKey, 0, windowStart);
      multi.zcard(redisKey);
      const res = await multi.exec();
      const count = Number(res?.[1]?.[1] ?? 0);
      if (count >= maxRequests) {
        return {
          allowed: false,
          remaining: 0,
          retryAfterSec: Math.ceil(windowMs / 1000),
        };
      }
      await this.kv.zadd(redisKey, now, `${now}-${Math.random()}`);
      await this.kv.pexpire(redisKey, windowMs);
      return {
        allowed: true,
        remaining: Math.max(0, maxRequests - count - 1),
        retryAfterSec: 0,
      };
    }

    const timestamps = (this.memoryRateLimits.get(key) ?? []).filter((t) => now - t < windowMs);
    if (timestamps.length >= maxRequests) {
      this.memoryRateLimits.set(key, timestamps);
      const oldest = timestamps[0] ?? now;
      return {
        allowed: false,
        remaining: 0,
        retryAfterSec: Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000)),
      };
    }
    timestamps.push(now);
    this.memoryRateLimits.set(key, timestamps);
    return {
      allowed: true,
      remaining: Math.max(0, maxRequests - timestamps.length),
      retryAfterSec: 0,
    };
  }

  async close(): Promise<void> {
    await Promise.allSettled([
      this.pub?.quit(),
      this.sub?.quit(),
      this.kv?.quit(),
    ]);
  }
}

export const pubSubBus = new PubSubBus();
