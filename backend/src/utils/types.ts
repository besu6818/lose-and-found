import type { FieldError } from './AppError';
import type { PaginationMeta } from './helpers';

export interface ApiResponse<T> {
    success: boolean;
    message?: string;
    data?: T;
    errors?: FieldError[];
    meta?: PaginationMeta & Record<string, unknown>;
}

export interface HealthStatus {
    status: 'ok' | 'degraded';
    uptime: number;
    timestamp: string;
    database: string;
}
