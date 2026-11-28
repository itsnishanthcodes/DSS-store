import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private client: Redis | null = null;
  private readonly inMemoryCache = new Map<string, { value: any; expiresAt?: number }>();
  private readonly rateLimits = new Map<string, { count: number; resetAt: number }>();
  private isConnectedState = false;

  private static readonly MAX_IN_MEMORY_ENTRIES = 2000;

  constructor(private readonly configService: ConfigService) {}

  /** Drop expired entries first; if still full, drop the oldest inserted 10%. */
  private evictInMemoryEntries() {
    const now = Date.now();
    for (const [k, v] of this.inMemoryCache) {
      if (v.expiresAt && now > v.expiresAt) this.inMemoryCache.delete(k);
    }
    if (this.inMemoryCache.size < RedisService.MAX_IN_MEMORY_ENTRIES) return;
    let toDrop = Math.ceil(RedisService.MAX_IN_MEMORY_ENTRIES / 10);
    for (const k of this.inMemoryCache.keys()) {
      if (toDrop-- <= 0) break;
      this.inMemoryCache.delete(k);
    }
  }

  async onModuleInit() {
    await this.initRedisTcp();
  }

  async onModuleDestroy() {
    if (this.client) {
      try {
        await this.client.quit();
        this.logger.log('Redis TCP connection closed.');
      } catch {
        this.client.disconnect();
      }
    }
  }

  /**
   * Initialize Redis via TCP socket (rediss:// for TLS or redis://)
   */
  private async initRedisTcp() {
    const redisUrl =
      this.configService.get<string>('REDIS_URL') ||
      this.configService.get<string>('UPSTASH_REDIS_URL') ||
      this.configService.get<string>('REDIS_TCP_URL');

    if (!redisUrl || redisUrl.includes('sample') || redisUrl.includes('CHANGE_ME')) {
      this.logger.warn(
        'Redis TCP connection URL (REDIS_URL) not configured. Operating with in-memory cache fallback.',
      );
      return;
    }

    try {
      const isTls = redisUrl.startsWith('rediss://');

      this.client = new Redis(redisUrl, {
        lazyConnect: true,
        maxRetriesPerRequest: 2,
        connectTimeout: 5000,
        tls: isTls ? { rejectUnauthorized: false } : undefined,
        retryStrategy: (times) => {
          if (times > 3) {
            this.logger.warn('Redis retry threshold reached; failing open to in-memory store.');
            return null; // stop reconnecting
          }
          return Math.min(times * 200, 2000);
        },
      });

      this.client.on('connect', () => {
        this.isConnectedState = true;
        this.logger.log('✅ Redis TCP socket connected.');
      });

      this.client.on('ready', () => {
        this.isConnectedState = true;
        this.logger.log('✅ Redis TCP client ready.');
      });

      this.client.on('error', (err) => {
        this.isConnectedState = false;
        this.logger.warn(`Redis TCP error: ${err.message}. Fail-open fallback active.`);
      });

      this.client.on('close', () => {
        this.isConnectedState = false;
      });

      // Test TCP connection
      await this.client.connect();
      const ping = await this.client.ping();
      this.isConnectedState = true;

      const maskedUrl = redisUrl.replace(/:\/\/([^:]+):([^@]+)@/, '://$1:***@');
      this.logger.log(`✅ Redis TCP connected successfully (${maskedUrl}): PING -> ${ping}`);
    } catch (err) {
      this.isConnectedState = false;
      this.logger.warn(`Failed to connect Redis via TCP: ${err.message}. Using in-memory fallback.`);
    }
  }

  /**
   * Get value from Redis (or in-memory fallback)
   */
  async get<T>(key: string): Promise<T | null> {
    if (this.isConnectedState && this.client) {
      try {
        const raw = await this.client.get(key);
        if (raw === null || raw === undefined) return null;
        try {
          return JSON.parse(raw) as T;
        } catch {
          return raw as unknown as T;
        }
      } catch (err) {
        this.logger.warn(`Redis TCP GET error for key "${key}": ${err.message}`);
      }
    }

    // In-memory fallback
    const item = this.inMemoryCache.get(key);
    if (!item) return null;
    if (item.expiresAt && Date.now() > item.expiresAt) {
      this.inMemoryCache.delete(key);
      return null;
    }
    return item.value as T;
  }

  /**
   * Set value in Redis with optional TTL in seconds
   */
  async set(key: string, value: any, ttlSeconds?: number): Promise<void> {
    const stringified = typeof value === 'string' ? value : JSON.stringify(value);

    if (this.isConnectedState && this.client) {
      try {
        if (ttlSeconds) {
          await this.client.set(key, stringified, 'EX', ttlSeconds);
        } else {
          await this.client.set(key, stringified);
        }
        return;
      } catch (err) {
        this.logger.warn(`Redis TCP SET error for key "${key}": ${err.message}`);
      }
    }

    // In-memory fallback (bounded so a long-running instance without Redis can't grow unbounded)
    if (this.inMemoryCache.size >= RedisService.MAX_IN_MEMORY_ENTRIES && !this.inMemoryCache.has(key)) {
      this.evictInMemoryEntries();
    }
    this.inMemoryCache.set(key, {
      value,
      expiresAt: ttlSeconds ? Date.now() + ttlSeconds * 1000 : undefined,
    });
  }

  /**
   * Delete key from Redis (or in-memory cache)
   */
  async del(key: string): Promise<void> {
    if (this.isConnectedState && this.client) {
      try {
        await this.client.del(key);
      } catch (err) {
        this.logger.warn(`Redis TCP DEL error for key "${key}": ${err.message}`);
      }
    }
    this.inMemoryCache.delete(key);
  }

  /**
   * Delete keys matching a pattern (e.g. "catalog:*")
   */
  async delByPattern(pattern: string): Promise<number> {
    let deleted = 0;
    if (this.isConnectedState && this.client) {
      try {
        // SCAN instead of KEYS: KEYS walks the whole keyspace in one blocking call and
        // stalls every other Redis request (rate limiting, cache reads) while it runs.
        let cursor = '0';
        do {
          const [next, keys] = await this.client.scan(cursor, 'MATCH', pattern, 'COUNT', 200);
          cursor = next;
          if (keys.length > 0) {
            deleted += await this.client.unlink(...keys);
          }
        } while (cursor !== '0');
      } catch (err) {
        this.logger.warn(`Redis TCP delByPattern error for "${pattern}": ${err.message}`);
      }
    }

    // Also invalidate matching in-memory cache keys
    const regex = new RegExp('^' + pattern.replace(/\*/g, '.*') + '$');
    for (const k of this.inMemoryCache.keys()) {
      if (regex.test(k)) {
        this.inMemoryCache.delete(k);
        deleted++;
      }
    }
    return deleted;
  }

  /**
   * Atomic sliding window rate limiter
   */
  async rateLimit(
    key: string,
    limit: number,
    windowSeconds: number = 60,
  ): Promise<{ allowed: boolean; current: number; limit: number; remaining: number; reset: number }> {
    if (this.isConnectedState && this.client) {
      try {
        const pipeline = this.client.multi();
        pipeline.incr(key);
        pipeline.ttl(key);
        const results = await pipeline.exec();
        const count = Number(results?.[0]?.[1] ?? 1);
        let ttl = Number(results?.[1]?.[1] ?? -1);

        if (count === 1 || ttl <= 0) {
          await this.client.expire(key, windowSeconds);
          ttl = windowSeconds;
        }

        const remaining = Math.max(0, limit - count);
        return {
          allowed: count <= limit,
          current: count,
          limit,
          remaining,
          reset: Math.max(1, ttl),
        };
      } catch (err) {
        this.logger.warn(`Redis TCP rateLimit error for "${key}": ${err.message}. Falling back to in-memory.`);
      }
    }

    // In-memory fallback
    const now = Date.now();
    let entry = this.rateLimits.get(key);
    if (!entry || now > entry.resetAt) {
      entry = { count: 1, resetAt: now + windowSeconds * 1000 };
      this.rateLimits.set(key, entry);
    } else {
      entry.count++;
    }

    const remaining = Math.max(0, limit - entry.count);
    const reset = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
    return {
      allowed: entry.count <= limit,
      current: entry.count,
      limit,
      remaining,
      reset,
    };
  }

  /**
   * Increment counter
   */
  async incr(key: string): Promise<number> {
    if (this.isConnectedState && this.client) {
      try {
        return await this.client.incr(key);
      } catch (err) {
        this.logger.warn(`Redis TCP INCR error for key "${key}": ${err.message}`);
      }
    }

    const current = (await this.get<number>(key)) || 0;
    const next = current + 1;
    await this.set(key, next);
    return next;
  }

  /**
   * Decrement counter
   */
  async decr(key: string): Promise<number> {
    if (this.isConnectedState && this.client) {
      try {
        return await this.client.decr(key);
      } catch (err) {
        this.logger.warn(`Redis TCP DECR error for key "${key}": ${err.message}`);
      }
    }

    const current = (await this.get<number>(key)) || 0;
    const next = current - 1;
    await this.set(key, next);
    return next;
  }

  /**
   * Check connection status
   */
  isConnected(): boolean {
    return this.isConnectedState && this.client !== null;
  }

  getClient(): Redis | null {
    return this.client;
  }
}
