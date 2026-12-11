import type { Request, Response, NextFunction } from 'express';
import { env } from '../config/env';
import { AppError } from '../utils/AppError';
import { logger } from '../utils/logger';
import { captureException } from '../services/monitoring.service';

export function notFoundHandler(req: Request, _res: Response, next: NextFunction): void {
    next(new AppError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}

export function errorHandler(
    err: Error | AppError,
    _req: Request,
    res: Response,
    _next: NextFunction
): void {
    if (err instanceof AppError) {
        res.status(err.statusCode).json({
            success: false,
            message: err.message,
            ...(err.details ? { errors: err.details } : {}),
        });
        return;
    }

    if (err.name === 'MulterError') {
        const message =
            (err as { code?: string }).code === 'LIMIT_FILE_SIZE'
                ? `Each image must be smaller than ${env.maxUploadSizeMb}MB`
                : err.message;
        res.status(400).json({ success: false, message });
        return;
    }

    if (err.name === 'ValidationError') {
        res.status(400).json({ success: false, message: err.message });
        return;
    }

    if (err.name === 'CastError') {
        res.status(400).json({
            success: false,
            message: `Invalid value: ${(err as { value?: unknown }).value}`,
        });
        return;
    }

    if ((err as { code?: number }).code === 11000) {
        res.status(409).json({
            success: false,
            message: 'A record with these details already exists',
        });
        return;
    }

    if (err.name === 'MongoServerError' || err.name === 'MongooseServerSelectionError') {
        res.status(503).json({ success: false, message: 'Database unavailable' });
        return;
    }

    if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
        res.status(401).json({ success: false, message: 'Invalid or expired session' });
        return;
    }

    logger.error({ err }, 'Unhandled request error');
    captureException(err);

    res.status(500).json({
        success: false,
        message: env.nodeEnv === 'production' ? 'Internal server error' : err.message,
    });
}
