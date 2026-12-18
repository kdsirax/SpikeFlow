import { createClient } from "redis";
import { logger } from "../logger/logger.js";

export const redisClient = createClient({
  ...(process.env.REDIS_URL !== undefined && { url: process.env.REDIS_URL }),
});

// Register event listeners once at module level (before any connect call)
redisClient.on("connect", () => {
  logger.info("🔴 Redis connected");
});

redisClient.on("error", (err) => {
  logger.error({ err }, "Redis error");
});

redisClient.on("reconnecting", () => {
  logger.warn("Redis reconnecting...");
});

/**
 * Call once at bootstrap. Idempotent — safe to call even if already open.
 *
 * Does not block startup: if Redis is unreachable the server still starts,
 * the cache runs fail-open (see CacheService), and the client keeps
 * reconnecting in the background.
 */
export async function connectRedis(): Promise<void> {
  if (redisClient.isOpen) return;

  redisClient.connect().catch((err: unknown) => {
    logger.error({ err }, "Initial Redis connection failed; running without cache until it recovers");
  });
}