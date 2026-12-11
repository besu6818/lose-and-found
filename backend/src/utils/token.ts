import jwt, { type SignOptions } from 'jsonwebtoken';
import type { Response } from 'express';
import { env } from '../config/env';

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

// Production serves the SPA from a different site (Vercel) than the API (Render),
// so the auth cookie must be SameSite=None + Secure or browsers drop it.
const cookieOptions = {
    httpOnly: true,
    secure: env.nodeEnv === 'production',
    sameSite: env.nodeEnv === 'production' ? ('none' as const) : ('lax' as const),
    path: '/',
};

export function signToken(userId: string): string {
    const options: SignOptions = { expiresIn: env.jwtExpiresIn as SignOptions['expiresIn'] };
    return jwt.sign({ sub: userId }, env.jwtSecret, options);
}

export function setTokenCookie(res: Response, token: string): void {
    res.cookie(env.cookieName, token, { ...cookieOptions, maxAge: SEVEN_DAYS_MS });
}

export function clearTokenCookie(res: Response): void {
    res.clearCookie(env.cookieName, cookieOptions);
}
