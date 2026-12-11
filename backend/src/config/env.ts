import path from 'path';
import dotenv from 'dotenv';

dotenv.config();

function requireEnv(key: string, fallback?: string): string {
    const value = process.env[key] ?? fallback;
    if (value === undefined) {
        throw new Error(`Missing required environment variable: ${key}`);
    }
    return value;
}

function bool(value: string | undefined, fallback: boolean): boolean {
    if (value === undefined) return fallback;
    return ['1', 'true', 'yes', 'on'].includes(value.toLowerCase());
}

function int(value: string | undefined, fallback: number): number {
    const parsed = parseInt(value ?? '', 10);
    return Number.isFinite(parsed) ? parsed : fallback;
}

const nodeEnv = process.env.NODE_ENV ?? 'development';

if (nodeEnv === 'production' && !process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET must be set in production');
}

const corsOrigin = process.env.CORS_ORIGIN ?? 'http://localhost:5173';

export const env = {
    nodeEnv,
    port: int(process.env.PORT, 5000),
    mongodbUri: requireEnv('MONGODB_URI', 'mongodb://127.0.0.1:27017/lost_and_found'),
    corsOrigin,
    publicBaseUrl: process.env.PUBLIC_BASE_URL ?? corsOrigin.split(',')[0].trim(),
    rateLimitWindowMs: int(process.env.RATE_LIMIT_WINDOW_MS, 900000),
    rateLimitMax: int(process.env.RATE_LIMIT_MAX, 1000),
    jwtSecret: requireEnv('JWT_SECRET', 'dev-only-insecure-secret-change-me'),
    jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '7d',
    cookieName: process.env.COOKIE_NAME ?? 'lf_token',
    uploadDir: path.resolve(process.cwd(), process.env.UPLOAD_DIR ?? 'uploads'),
    maxUploadSizeMb: int(process.env.MAX_UPLOAD_SIZE_MB, 5),
    matchThreshold: int(process.env.MATCH_THRESHOLD, 45),
    aiServiceUrl: process.env.AI_SERVICE_URL ?? 'http://127.0.0.1:8000',
    resetTokenExpiresMinutes: int(process.env.RESET_TOKEN_EXPIRES_MINUTES, 30),
    logLevel: process.env.LOG_LEVEL ?? 'info',

    // Cross-site cookies need CSRF protection; only enforce in production by default.
    csrfEnabled: bool(process.env.CSRF_ENABLED, nodeEnv === 'production'),
    csrfCookieName: process.env.CSRF_COOKIE_NAME ?? 'lf_csrf',

    redisUrl: process.env.REDIS_URL || undefined,

    storageDriver: (process.env.STORAGE_DRIVER === 's3' ? 's3' : 'local') as 'local' | 's3',
    s3: {
        bucket: process.env.S3_BUCKET ?? '',
        region: process.env.S3_REGION ?? 'us-east-1',
        endpoint: process.env.S3_ENDPOINT || undefined,
        accessKeyId: process.env.S3_ACCESS_KEY_ID || undefined,
        secretAccessKey: process.env.S3_SECRET_ACCESS_KEY || undefined,
        publicBaseUrl: (process.env.S3_PUBLIC_BASE_URL ?? '').replace(/\/$/, ''),
    },

    smtp: {
        host: process.env.SMTP_HOST ?? '',
        port: int(process.env.SMTP_PORT, 587),
        secure: bool(process.env.SMTP_SECURE, false),
        user: process.env.SMTP_USER ?? '',
        pass: process.env.SMTP_PASS ?? '',
        from: process.env.MAIL_FROM ?? 'Haramaya Lost & Found <no-reply@lostfound.edu>',
    },

    sms: {
        provider: (process.env.SMS_PROVIDER ?? '') as '' | 'africastalking' | 'twilio',
        apiKey: process.env.SMS_API_KEY ?? '',
        username: process.env.SMS_USERNAME ?? '',
        senderId: process.env.SMS_SENDER_ID ?? '',
        twilioSid: process.env.TWILIO_ACCOUNT_SID ?? '',
        twilioToken: process.env.TWILIO_AUTH_TOKEN ?? '',
        twilioFrom: process.env.TWILIO_FROM ?? '',
    },

    push: {
        publicKey: process.env.VAPID_PUBLIC_KEY ?? '',
        privateKey: process.env.VAPID_PRIVATE_KEY ?? '',
        subject: process.env.VAPID_SUBJECT ?? 'mailto:admin@lostfound.edu',
    },

    llm: {
        apiKey: process.env.LLM_API_KEY ?? '',
        baseUrl: (process.env.LLM_BASE_URL ?? 'https://api.openai.com/v1').replace(/\/$/, ''),
        model: process.env.LLM_MODEL ?? 'gpt-4o-mini',
        timeoutMs: int(process.env.LLM_TIMEOUT_MS, 12000),
    },

    retentionEnabled: bool(process.env.RETENTION_ENABLED, true),
    retentionDays: int(process.env.RETENTION_DAYS, 90),

    sentryDsn: process.env.SENTRY_DSN || undefined,
};
