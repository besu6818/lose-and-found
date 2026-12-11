import pino from 'pino';
import { env } from '../config/env';

export const logger = pino({
    level: env.logLevel,
    base: { service: 'lost-and-found-api' },
    redact: {
        paths: ['req.headers.authorization', 'req.headers.cookie', 'req.body.password'],
        remove: true,
    },
});

export default logger;
