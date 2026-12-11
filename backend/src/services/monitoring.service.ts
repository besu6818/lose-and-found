import { env } from '../config/env';
import { logger } from '../utils/logger';

type SentryLike = {
    init(options: Record<string, unknown>): void;
    captureException(error: unknown, context?: unknown): void;
};

let sentry: SentryLike | null = null;

export function isMonitoringEnabled(): boolean {
    return Boolean(env.sentryDsn);
}

export async function initMonitoring(): Promise<void> {
    if (!env.sentryDsn) return;
    try {
        const module = (await import('@sentry/node')) as unknown as SentryLike;
        module.init({
            dsn: env.sentryDsn,
            environment: env.nodeEnv,
            tracesSampleRate: 0.1,
        });
        sentry = module;
        logger.info('Sentry monitoring enabled');
    } catch (error) {
        logger.warn({ error: String(error) }, 'Sentry initialisation failed');
    }
}

export function captureException(error: unknown): void {
    sentry?.captureException(error);
}
