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
  degraded?: boolean;
};

// Bounded in-memory fallback for local dev or emergency circuit-breaker window
const memoryBuckets = new Map<string, { count: number; expiresAt: number }>();
const CIRCUIT_BREAKER_COOLDOWN_MS = 30_000;
let redisCircuitOpenUntil = 0;

function memoryRateLimit(
  key: string,
  options: RateLimitOptions,
  degraded: boolean = false,
): RateLimitResult {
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
    ...(degraded ? { degraded: true } : {}),
  };
}

function handleRedisFailure(
  key: string,
  options: RateLimitOptions,
  reason: unknown,
): RateLimitResult {
  const now = Date.now();
  if (now >= redisCircuitOpenUntil) {
    console.error("Distributed rate-limiter degraded (Redis unavailable):", {
      keyPrefix: key.slice(0, 16),
      reason: reason instanceof Error ? reason.message : String(reason),
    });
  }
  redisCircuitOpenUntil = now + CIRCUIT_BREAKER_COOLDOWN_MS;

  // Fail-closed in production when explicitly configured; otherwise enforce a tight
  // emergency per-instance cap so Redis outages cannot be used to bypass limits.
  if (
    process.env.NODE_ENV === "production" &&
    process.env.CONTACT_RATE_LIMIT_FAIL_CLOSED === "true"
  ) {
    return {
      success: false,
      count: options.limit + 1,
      limit: options.limit,
      remaining: 0,
      degraded: true,
    };
  }

  const emergencyLimit = Math.max(1, Math.min(2, Math.floor(options.limit / 5)));
  return memoryRateLimit(key, { ...options, limit: emergencyLimit }, true);
}

async function ensureRedisReady(timeoutMs: number = 1500): Promise<void> {
  if (!redis) return;
  if (redis.status === "ready") return;

  if (redis.status === "wait") {
    await redis.connect();
  }

  const statusAfterConnect: string = redis.status;
  if (statusAfterConnect === "ready") return;

  await new Promise<void>((resolve, reject) => {
    const client = redis!;
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error(`Redis ready timeout (status=${client.status})`));
    }, timeoutMs);

    const onReady = () => {
      cleanup();
      resolve();
    };
    const onError = (err: Error) => {
      cleanup();
      reject(err);
    };
    const cleanup = () => {
      clearTimeout(timer);
      client.off("ready", onReady);
      client.off("error", onError);
    };

    client.once("ready", onReady);
    client.once("error", onError);
  });
}

/**
 * Fixed Window Rate Limiter using Redis with circuit-breaker & tight degraded fallback.
 */
export async function rateLimit(
  key: string,
  options: RateLimitOptions = { limit: 10, windowMs: 60 * 1000 },
): Promise<RateLimitResult> {
  if (!redis) {
    if (process.env.NODE_ENV === "production") {
      // Without Redis in production, enforce a conservative per-instance limit
      const conservativeLimit = Math.max(1, Math.min(options.limit, 5));
      return memoryRateLimit(key, { ...options, limit: conservativeLimit }, true);
    }
    return memoryRateLimit(key, options);
  }

  if (Date.now() < redisCircuitOpenUntil) {
    return handleRedisFailure(key, options, "Redis circuit-breaker open");
  }

  const currentMinute = Math.floor(Date.now() / options.windowMs);
  const redisKey = `rate-limit:${key}:${currentMinute}`;

  try {
    await ensureRedisReady();

    const result = await redis
      .multi()
      .incr(redisKey)
      .pexpire(redisKey, options.windowMs)
      .exec();

    const [incrError, incrValue] = result?.[0] ?? [];
    if (incrError || typeof incrValue !== "number") {
      return handleRedisFailure(key, options, incrError ?? "Invalid Redis incr response");
    }

    return {
      success: incrValue <= options.limit,
      count: incrValue,
      limit: options.limit,
      remaining: Math.max(0, options.limit - incrValue),
    };
  } catch (error) {
    return handleRedisFailure(key, options, error);
  }
}
