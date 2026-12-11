import type { Server as HttpServer } from 'http';
import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { getRedisClient } from '../utils/redis';
import { logger } from '../utils/logger';

let io: Server | null = null;

function readCookie(header: string | undefined, name: string): string | undefined {
    if (!header) return undefined;
    for (const part of header.split(';')) {
        const [key, ...rest] = part.trim().split('=');
        if (key === name) return decodeURIComponent(rest.join('='));
    }
    return undefined;
}

async function attachRedisAdapter(server: Server): Promise<void> {
    const redis = getRedisClient();
    if (!redis) return;
    try {
        const { createAdapter } = await import('@socket.io/redis-adapter');
        const publisher = redis.duplicate();
        const subscriber = redis.duplicate();
        await Promise.all([publisher.connect(), subscriber.connect()]);
        server.adapter(createAdapter(publisher, subscriber));
        logger.info('Socket.IO Redis adapter enabled');
    } catch (error) {
        logger.warn({ error: String(error) }, 'Socket.IO Redis adapter unavailable; using single node');
    }
}

export function initSocket(server: HttpServer): Server {
    io = new Server(server, {
        cors: {
            origin: env.corsOrigin.split(',').map((origin) => origin.trim()),
            credentials: true,
        },
    });

    void attachRedisAdapter(io);

    io.use((socket, next) => {
        const token = readCookie(socket.request.headers.cookie, env.cookieName);
        if (!token) return next(new Error('Authentication required'));
        try {
            const payload = jwt.verify(token, env.jwtSecret) as { sub?: string };
            if (!payload.sub) return next(new Error('Authentication required'));
            socket.data.userId = payload.sub;
            return next();
        } catch {
            return next(new Error('Authentication required'));
        }
    });

    io.on('connection', (socket) => {
        const userId = socket.data.userId as string | undefined;
        if (userId) socket.join(`user:${userId}`);
    });

    return io;
}

export function emitToUser(userId: string, event: string, payload: unknown): void {
    io?.to(`user:${userId}`).emit(event, payload);
}
