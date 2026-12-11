import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { User, type UserRole } from '../models/User';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';

export interface AuthUser {
    id: string;
    role: UserRole;
    email: string;
    fullName: string;
}

export interface AuthRequest extends Request {
    user?: AuthUser;
}

function extractToken(req: Request): string | undefined {
    const fromCookie = (req.cookies as Record<string, string> | undefined)?.[env.cookieName];
    if (fromCookie) return fromCookie;

    const header = req.headers.authorization;
    if (header?.startsWith('Bearer ')) return header.slice(7).trim();

    return undefined;
}

async function resolveUser(token: string): Promise<AuthUser | undefined> {
    let payload: { sub?: string };
    try {
        payload = jwt.verify(token, env.jwtSecret) as { sub?: string };
    } catch {
        return undefined;
    }
    if (!payload.sub) return undefined;

    const user = await User.findById(payload.sub).select('_id role email fullName isActive');
    if (!user || !user.isActive) return undefined;

    return { id: user.id, role: user.role, email: user.email, fullName: user.fullName };
}

export const protect = asyncHandler<AuthRequest>(async (req, _res, next) => {
    const token = extractToken(req);
    if (!token) throw new AppError(401, 'Authentication required');

    const user = await resolveUser(token);
    if (!user) throw new AppError(401, 'Invalid or expired session');

    req.user = user;
    next();
});

/** Attaches the user when a valid token is present, but never rejects the request. */
export const optionalAuth = asyncHandler<AuthRequest>(async (req, _res, next) => {
    const token = extractToken(req);
    if (token) {
        const user = await resolveUser(token);
        if (user) req.user = user;
    }
    next();
});

export const authorize =
    (...roles: UserRole[]) =>
        (req: AuthRequest, _res: Response, next: NextFunction): void => {
            if (!req.user) {
                next(new AppError(401, 'Authentication required'));
                return;
            }
            if (!roles.includes(req.user.role)) {
                next(new AppError(403, 'You do not have permission to perform this action'));
                return;
            }
            next();
        };
