import type { Request, Response } from 'express';
import { getConnectionState } from '../config';
import type { ApiResponse, HealthStatus } from '../utils/types';

export const getHealth = (_req: Request, res: Response<ApiResponse<HealthStatus>>): void => {
    const dbState = getConnectionState();
    res.status(200).json({
        success: true,
        data: {
            status: dbState === 'connected' ? 'ok' : 'degraded',
            uptime: Math.floor(process.uptime()),
            timestamp: new Date().toISOString(),
            database: dbState,
        },
    });
};

export const getRoot = (_req: Request, res: Response<ApiResponse<unknown>>): void => {
    res.status(200).json({
        success: true,
        message: 'Lost and Found Management System API',
        data: { docs: '/api/v1/health' },
    });
};
