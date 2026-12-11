import { createClient, type RedisClientType } from 'redis';
import { env } from '../config/env';
import { logger } from './logger';

let client: RedisClientType | null = null;

/** Shared Redis client; returns null when REDIS_URL is not configured. */
export function getRedisClient(): RedisClientType | null {
    if (!env.redisUrl) return null;
    if (!client) {
        client = createClient({ url: env.redisUrl });
        client.on('error', (error) => {
            logger.warn({ error: String(error) }, 'Redis connection error');
        });
        void client.connect().catch((error) => {
            logger.warn({ error: String(error) }, 'Redis unavailable; falling back to memory stores');
        });
    }
    return client;
}

export function isRedisEnabled(): boolean {
    return Boolean(env.redisUrl);
}
