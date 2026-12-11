import crypto from 'crypto';
import type { Request, Response, NextFunction } from 'express';
import { env } from '../config/env';
import { AppError } from '../utils/AppError';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const EXEMPT_PATHS = new Set([
    '/auth/login',
    '/auth/register',
    '/auth/forgot-password',
    '/auth/reset-password',
]);

function isProduction(): boolean {
    return env.nodeEnv === 'production';
}

/**
 * Double-submit CSRF protection: a readable cookie is issued on every API
 * request and mutating cookie-authenticated requests must echo it in the
 * X-CSRF-Token header. Bearer-token clients are unaffected.
 */
export function csrfProtection(req: Request, res: Response, next: NextFunction): void {
    const cookies = req.cookies as Record<string, string> | undefined;
    let token = cookies?.[env.csrfCookieName];

    if (!token) {
        token = crypto.randomBytes(24).toString('hex');
        res.cookie(env.csrfCookieName, token, {
            httpOnly: false,
            secure: isProduction(),
            sameSite: isProduction() ? 'none' : 'lax',
            path: '/',
            maxAge: 7 * 24 * 60 * 60 * 1000,
        });
        if (cookies) cookies[env.csrfCookieName] = token;
    }

    if (!env.csrfEnabled || SAFE_METHODS.has(req.method)) {
        next();
        return;
    }

    const path = req.originalUrl.replace(/^\/api\/v\d+/, '').split('?')[0];
    if (EXEMPT_PATHS.has(path)) {
        next();
        return;
    }

    const hasSessionCookie = Boolean(cookies?.[env.cookieName]);
    const usesBearer = req.headers.authorization?.startsWith('Bearer ');
    if (!hasSessionCookie || usesBearer) {
        next();
        return;
    }

    const header = req.get('x-csrf-token');
    if (!header || header !== token) {
        next(new AppError(403, 'Invalid or missing CSRF token'));
        return;
    }

    next();
}
