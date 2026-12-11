import { env } from '../config/env';
import { logger } from '../utils/logger';

export function isSmsConfigured(): boolean {
    if (env.sms.provider === 'africastalking') return Boolean(env.sms.apiKey && env.sms.username);
    if (env.sms.provider === 'twilio') return Boolean(env.sms.twilioSid && env.sms.twilioToken && env.sms.twilioFrom);
    return false;
}

function normalisePhone(phone: string): string | undefined {
    const cleaned = phone.replace(/[^\d+]/g, '');
    if (!cleaned) return undefined;
    if (cleaned.startsWith('+')) return cleaned;
    if (cleaned.startsWith('251')) return `+${cleaned}`;
    if (cleaned.startsWith('0')) return `+251${cleaned.slice(1)}`;
    return `+${cleaned}`;
}

/** Sends an SMS through Africa's Talking or Twilio. Returns false when not configured. */
export async function sendSms(to: string, message: string): Promise<boolean> {
    if (!isSmsConfigured()) return false;
    const phone = normalisePhone(to);
    if (!phone) return false;

    try {
        if (env.sms.provider === 'africastalking') {
            const body = new URLSearchParams({
                username: env.sms.username,
                to: phone,
                message,
                ...(env.sms.senderId ? { from: env.sms.senderId } : {}),
            });
            const response = await fetch('https://api.africastalking.com/version1/messaging', {
                method: 'POST',
                headers: {
                    apiKey: env.sms.apiKey,
                    'Content-Type': 'application/x-www-form-urlencoded',
                    Accept: 'application/json',
                },
                body,
                signal: AbortSignal.timeout(10000),
            });
            if (!response.ok) throw new Error(`Africa's Talking responded ${response.status}`);
            return true;
        }

        const credentials = Buffer.from(`${env.sms.twilioSid}:${env.sms.twilioToken}`).toString('base64');
        const body = new URLSearchParams({ To: phone, From: env.sms.twilioFrom, Body: message });
        const response = await fetch(
            `https://api.twilio.com/2010-04-01/Accounts/${env.sms.twilioSid}/Messages.json`,
            {
                method: 'POST',
                headers: {
                    Authorization: `Basic ${credentials}`,
                    'Content-Type': 'application/x-www-form-urlencoded',
                },
                body,
                signal: AbortSignal.timeout(10000),
            }
        );
        if (!response.ok) throw new Error(`Twilio responded ${response.status}`);
        return true;
    } catch (error) {
        logger.warn({ error: String(error), to: phone }, 'SMS delivery failed');
        return false;
    }
}
