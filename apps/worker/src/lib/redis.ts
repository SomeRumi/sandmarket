import IORedis from 'ioredis';
import { createLogger } from './logger';

const logger = createLogger('worker:redis');

export function createRedisConnection(): IORedis {
  const url = process.env.REDIS_URL || 'redis://localhost:6379';
  const redis = new IORedis(url, {
    maxRetriesPerRequest: null, // required for BullMQ
    enableReadyCheck: false,
    lazyConnect: true,
  });

  redis.on('connect', () => logger.info('Redis connected'));
  redis.on('error', (err) => logger.error({ err }, 'Redis error'));
  redis.on('close', () => logger.warn('Redis connection closed'));

  return redis;
}
