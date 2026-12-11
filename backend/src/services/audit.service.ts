import type { Request } from 'express';
import { AuditLog } from '../models';
import type { AuthUser } from '../middleware/auth';

export interface AuditInput {
    actor?: AuthUser;
    action: string;
    targetType: string;
    targetId?: string;
    metadata?: Record<string, unknown>;
    req?: Request;
}

/** Audit logging must never break the request that triggered it. */
export async function logAudit(input: AuditInput): Promise<void> {
    try {
        const forwarded = input.req?.headers['x-forwarded-for'];
        const ip =
            (Array.isArray(forwarded) ? forwarded[0] : forwarded?.split(',')[0])?.trim() ??
            input.req?.ip;

        await AuditLog.create({
            actor: input.actor?.id,
            actorName: input.actor?.fullName,
            actorRole: input.actor?.role,
            action: input.action,
            targetType: input.targetType,
            targetId: input.targetId,
            metadata: input.metadata,
            ip,
            userAgent: input.req?.headers['user-agent'],
        });
    } catch (error) {
        // eslint-disable-next-line no-console
        console.error('[audit] failed to record action', error);
    }
}
