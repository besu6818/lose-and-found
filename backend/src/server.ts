import http from 'http';
import cron from 'node-cron';
import { createApp } from './app';
import { env } from './config/env';
import { connectDatabase, disconnectDatabase } from './config';
import { initSocket } from './services/socket.service';
import { initMonitoring } from './services/monitoring.service';
import { runRetentionSweep } from './services/retention.service';
import { getRedisClient } from './utils/redis';
import { logger } from './utils/logger';

const app = createApp();
const server = http.createServer(app);
initSocket(server);

async function start(): Promise<void> {
    try {
        await initMonitoring();
        await connectDatabase();
        getRedisClient();
        server.listen(env.port, () => {
            logger.info(
                `API listening on http://localhost:${env.port}/api/v1/health (${env.nodeEnv})`
            );
        });

        if (env.retentionEnabled) {
            cron.schedule('0 3 * * *', () => {
                void runRetentionSweep().catch((error) =>
                    logger.warn({ error: String(error) }, 'Retention sweep failed')
                );
            });
            logger.info(`Retention job scheduled daily at 03:00 (older than ${env.retentionDays} days)`);
        }
    } catch (err) {
        logger.error({ err }, 'Failed to start');
        process.exit(1);
    }
}

async function shutdown(signal: string): Promise<void> {
    logger.info(`${signal} received, shutting down...`);
    server.close(async () => {
        await disconnectDatabase();
        logger.info('Server closed');
        process.exit(0);
    });
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));

void start();
