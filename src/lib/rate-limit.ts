import { redis } from "./redis";

interface RateLimitOptions {
  limit: number;
  windowMs: number;
}

type RateLimitResult = {
  success: boolean;
  count: number;
  limit: number;
  remaining: number;
};

// In-memory fallback for environments without Redis (e.g., serverless or local dev)
const memoryBuckets = new Map<string, { count: number; expiresAt: number }>();

function memoryRateLimit(key: string, options: RateLimitOptions): RateLimitResult {
  const now = Date.now();
  const bucket = Math.floor(now / options.windowMs);
  const bucketKey = `${key}:${bucket}`;

  if (memoryBuckets.size > 1000) {
    for (const [k, entry] of memoryBuckets.entries()) {
      if (entry.expiresAt <= now) {
        memoryBuckets.delete(k);
      }
    }
  }

  const existing = memoryBuckets.get(bucketKey);
  const count = existing && existing.expiresAt > now ? existing.count + 1 : 1;
  memoryBuckets.set(bucketKey, {
    count,
    expiresAt: (bucket + 1) * options.windowMs,
  });

  return {
    success: count <= options.limit,
    count,
    limit: options.limit,
    remaining: Math.max(0, options.limit - count),
  };
}

/**
 * Fixed Window Rate Limiter using Redis with automatic in-memory fallback.
 */
export async function rateLimit(
  key: string,
  options: RateLimitOptions = { limit: 10, windowMs: 60 * 1000 }
): Promise<RateLimitResult> {
  if (!redis) {
    return memoryRateLimit(key, options);
  }

  const currentMinute = Math.floor(Date.now() / options.windowMs);
  const redisKey = `rate-limit:${key}:${currentMinute}`;

  try {
    if (redis.status === "wait") {
      await redis.connect();
    }

    const result = await redis
      .multi()
      .incr(redisKey)
      .pexpire(redisKey, options.windowMs)
      .exec();

    const [incrError, incrValue] = result?.[0] ?? [];
    if (incrError || typeof incrValue !== "number") {
      return memoryRateLimit(key, options);
    }

    return {
      success: incrValue <= options.limit,
      count: incrValue,
      limit: options.limit,
      remaining: Math.max(0, options.limit - incrValue),
    };
  } catch (error) {
    console.warn(
      "Redis rate-limit unavailable, falling back to memory:",
      error instanceof Error ? error.message : error
    );
    return memoryRateLimit(key, options);
  }
}
