import { redisClient } from "./redis.js";
import { logger } from "../logger/logger.js";

/** Cache TTL for MVP — 5 minutes */
export const CACHE_TTL_SECONDS = 300;

/**
 * Canonical cache key factories.
 * Use these everywhere — never construct keys manually.
 */
export const CacheKeys = {
  operation: (operationName: string) => `operation:${operationName}`,
  graphqlService: (id: string) => `graphql-service:${id}`,
  routingPolicy: (operationId: string) => `routing-policy:${operationId}`,
  resolvedRequest: (operationName: string) => `resolved-request:${operationName}`,
} as const;

/**
 * Redis-backed cache. Every method is fail-open: if Redis is down or errors,
 * the call is logged and treated as a miss / no-op, so the gateway falls back
 * to Postgres instead of failing client requests.
 */
export class CacheService {
  /**
   * Read a value from cache.
   * Returns null on a miss (key absent or expired) or when Redis is unavailable.
   */
  async get<T>(key: string): Promise<T | null> {
    if (!redisClient.isReady) return null;
    try {
      const value = await redisClient.get(key);
      if (!value) return null;

      logger.debug({ key }, "Cache hit");
      return JSON.parse(value) as T;
    } catch (err) {
      logger.warn({ key, err }, "Cache read failed; treating as miss");
      return null;
    }
  }

  /**
   * Write a value to cache with a TTL (seconds).
   */
  async set<T>(key: string, value: T, ttl: number = CACHE_TTL_SECONDS): Promise<void> {
    if (!redisClient.isReady) return;
    try {
      await redisClient.set(key, JSON.stringify(value), { EX: ttl });
      logger.debug({ key, ttl }, "Cache set");
    } catch (err) {
      logger.warn({ key, err }, "Cache write failed; continuing without cache");
    }
  }

  /**
   * Invalidate a single key.
   * Call after any write to the underlying Postgres record.
   */
  async delete(key: string): Promise<void> {
    if (!redisClient.isReady) {
      logger.warn({ key }, "Redis unavailable; cache entry not invalidated (it expires with its TTL)");
      return;
    }
    try {
      await redisClient.del(key);
      logger.debug({ key }, "Cache invalidated");
    } catch (err) {
      logger.warn({ key, err }, "Cache invalidation failed");
    }
  }
}

export const cacheService = new CacheService();