import nodemailer, { type Transporter } from 'nodemailer';
import { env } from '../config/env';
import { logger } from '../utils/logger';

let transport: Transporter | null | undefined;

function getTransport(): Transporter | null {
    if (transport !== undefined) return transport;
    if (!env.smtp.host) {
        transport = null;
        return transport;
    }
    transport = nodemailer.createTransport({
        host: env.smtp.host,
        port: env.smtp.port,
        secure: env.smtp.secure,
        auth: env.smtp.user ? { user: env.smtp.user, pass: env.smtp.pass } : undefined,
    });
    return transport;
}

export function isMailConfigured(): boolean {
    return Boolean(env.smtp.host);
}

export interface MailInput {
    to: string;
    subject: string;
    text: string;
    html?: string;
}

export async function sendMail(input: MailInput): Promise<boolean> {
    const mailer = getTransport();
    if (!mailer) {
        logger.info({ to: input.to, subject: input.subject }, 'SMTP not configured; email skipped');
        return false;
    }
    try {
        await mailer.sendMail({ from: env.smtp.from, ...input });
        return true;
    } catch (error) {
        logger.warn({ error: String(error), to: input.to }, 'Email delivery failed');
        return false;
    }
}

export function escapeHtml(value: string): string {
    return value
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}
