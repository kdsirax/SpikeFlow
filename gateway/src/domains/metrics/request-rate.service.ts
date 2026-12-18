import { redisClient } from "../../shared/cache/redis.js";
import { logger } from "../../shared/logger/logger.js";

/** Length of the sliding window used for request velocity. */
export const REQUEST_RATE_WINDOW_SECONDS = 60;

/**
 * Tracks request velocity per operation as "requests in the last 60 seconds"
 * (i.e. requests per minute), which is what RoutingPolicy.requestThreshold means.
 *
 * Counts live in Redis in per-second buckets so several gateway instances share
 * one view of traffic. If Redis is unavailable it falls back to an in-process
 * sliding window, so routing keeps working (per instance) during an outage.
 */
export class RequestRateService {
  private readonly local = new Map<string, number[]>();

  constructor(private readonly windowSeconds: number = REQUEST_RATE_WINDOW_SECONDS) {}

  /**
   * Records one request for the operation and returns the request count in the
   * current window, including this request.
   */
  async recordAndGetRate(operationId: string, nowMs: number = Date.now()): Promise<number> {
    if (redisClient.isReady) {
      try {
        return await this.recordInRedis(operationId, nowMs);
      } catch (err) {
        logger.warn({ err, operationId }, "Request rate tracking via Redis failed; using local window");
      }
    }
    return this.recordLocally(operationId, nowMs);
  }

  private async recordInRedis(operationId: string, nowMs: number): Promise<number> {
    const nowSec = Math.floor(nowMs / 1000);
    const key = (sec: number) => `rate:${operationId}:${sec}`;

    await redisClient
      .multi()
      .incr(key(nowSec))
      .expire(key(nowSec), this.windowSeconds * 2)
      .exec();

    const keys = Array.from({ length: this.windowSeconds }, (_, i) => key(nowSec - i));
    const counts = await redisClient.mGet(keys);
    return counts.reduce<number>((sum, c) => sum + (c ? Number(c) : 0), 0);
  }

  private recordLocally(operationId: string, nowMs: number): number {
    const cutoff = nowMs - this.windowSeconds * 1000;
    const timestamps = (this.local.get(operationId) ?? []).filter((t) => t > cutoff);
    timestamps.push(nowMs);
    this.local.set(operationId, timestamps);
    return timestamps.length;
  }
}
