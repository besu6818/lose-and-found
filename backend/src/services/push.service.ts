import webpush from 'web-push';
import { env } from '../config/env';
import { PushSubscription } from '../models/PushSubscription';
import { logger } from '../utils/logger';

let configured: boolean | undefined;

export function isPushConfigured(): boolean {
    return Boolean(env.push.publicKey && env.push.privateKey);
}

export function getVapidPublicKey(): string | null {
    return isPushConfigured() ? env.push.publicKey : null;
}

function ensureConfigured(): boolean {
    if (configured !== undefined) return configured;
    if (!isPushConfigured()) {
        configured = false;
        return configured;
    }
    webpush.setVapidDetails(env.push.subject, env.push.publicKey, env.push.privateKey);
    configured = true;
    return configured;
}

export interface PushPayload {
    title: string;
    body: string;
    url?: string;
    tag?: string;
}

/** Sends a web-push notification to every device registered for the user. */
export async function sendPushToUser(userId: string, payload: PushPayload): Promise<number> {
    if (!ensureConfigured()) return 0;

    const subscriptions = await PushSubscription.find({ user: userId });
    let delivered = 0;

    for (const subscription of subscriptions) {
        try {
            await webpush.sendNotification(
                {
                    endpoint: subscription.endpoint,
                    keys: { p256dh: subscription.p256dh, auth: subscription.auth },
                },
                JSON.stringify(payload)
            );
            delivered += 1;
        } catch (error) {
            const statusCode = (error as { statusCode?: number }).statusCode;
            if (statusCode === 404 || statusCode === 410) {
                await subscription.deleteOne();
            } else {
                logger.warn({ error: String(error) }, 'Web push delivery failed');
            }
        }
    }

    return delivered;
}
