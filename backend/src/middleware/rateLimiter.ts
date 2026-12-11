import rateLimit from 'express-rate-limit';
import { RedisStore } from 'rate-limit-redis';
import { env } from '../config/env';
import { getRedisClient } from '../utils/redis';
import { logger } from '../utils/logger';

const redis = getRedisClient();

if (env.redisUrl && !redis) {
    logger.warn('REDIS_URL set but client unavailable; using in-memory rate limiting');
}

function store(prefix: string): RedisStore | undefined {
    if (!redis) return undefined;
    return new RedisStore({
        prefix,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        sendCommand: (...args: string[]) => redis.sendCommand(args) as any,
    });
}

const apiStore = store('rl:api:');
const authStore = store('rl:auth:');

export const apiLimiter = rateLimit({
    windowMs: env.rateLimitWindowMs,
    max: env.rateLimitMax,
    standardHeaders: true,
    legacyHeaders: false,
    ...(apiStore ? { store: apiStore } : {}),
    message: { success: false, message: 'Too many requests, please try again later.' },
});

/** Stricter limiter for credential endpoints. */
export const authLimiter = rateLimit({
    windowMs: env.rateLimitWindowMs,
    max: 20,
    standardHeaders: true,
    legacyHeaders: false,
    ...(authStore ? { store: authStore } : {}),
    message: { success: false, message: 'Too many attempts, please try again later.' },
});
