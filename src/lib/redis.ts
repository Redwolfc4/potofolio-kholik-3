import Redis from "ioredis";

// Reuse the Redis connection in development to prevent hot-reload exhaustion
const globalForRedis = global as unknown as { redis?: Redis | null };

function createRedisClient(): Redis | null {
  const redisHost = process.env.REDIS_HOST?.trim();
  if (!redisHost) {
    return null;
  }

  const redisPort = process.env.REDIS_PORT
    ? parseInt(process.env.REDIS_PORT, 10)
    : 6379;
  const redisUsername = process.env.REDIS_USERNAME || undefined;
  const redisPassword = process.env.REDIS_PASSWORD || undefined;

  const client = new Redis({
    host: redisHost,
    port: Number.isFinite(redisPort) ? redisPort : 6379,
    username: redisUsername,
    password: redisPassword,
    lazyConnect: true,
    enableOfflineQueue: false,
    connectTimeout: 2000,
    maxRetriesPerRequest: 1,
    retryStrategy: () => null,
  });

  // Prevent unhandled error events from crashing the process
  client.on("error", (err) => {
    console.warn("Redis connection warning:", err.message);
  });

  return client;
}

export const redis: Redis | null =
  globalForRedis.redis !== undefined
    ? globalForRedis.redis
    : createRedisClient();

if (process.env.NODE_ENV !== "production") {
  globalForRedis.redis = redis;
}
