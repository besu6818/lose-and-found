import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import pinoHttp from 'pino-http';
import swaggerUi from 'swagger-ui-express';
import { env } from './config/env';
import {
    apiLimiter,
    avatarDir,
    csrfProtection,
    itemImageDir,
    notFoundHandler,
    errorHandler,
} from './middleware';
import { API_PREFIX, API_VERSION } from './config/constants';
import { logger } from './utils/logger';
import { openapiSpec } from './docs/openapi';
import routes from './routes';

export function createApp(): express.Express {
    const app = express();

    // Behind Render/Vercel proxy the client IP arrives in X-Forwarded-For.
    app.set('trust proxy', 1);

    app.use(
        pinoHttp({
            logger,
            autoLogging: {
                ignore: (req) => req.url?.startsWith(`${API_PREFIX}/${API_VERSION}/health`) ?? false,
            },
        })
    );

    app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
    app.use(
        cors({
            origin: env.corsOrigin.split(',').map((origin) => origin.trim()),
            credentials: true,
        })
    );
    app.use(compression());
    app.use(cookieParser());
    app.use(express.json({ limit: '10mb' }));
    app.use(express.urlencoded({ extended: true }));
    app.use(csrfProtection);

    // Only public item images and avatars are served statically; claim evidence stays behind auth.
    app.use('/uploads/items', express.static(itemImageDir, { maxAge: '7d' }));
    app.use('/uploads/avatars', express.static(avatarDir, { maxAge: '7d' }));

    app.get('/api/docs.json', (_req, res) => res.json(openapiSpec));
    app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openapiSpec));

    app.use(`${API_PREFIX}/${API_VERSION}`, apiLimiter, routes);

    app.use(notFoundHandler);
    app.use(errorHandler);

    return app;
}
