import { Item } from '../models';
import { env } from '../config/env';
import { createNotification } from './notification.service';
import { logAudit } from './audit.service';
import { logger } from '../utils/logger';

const DAY_MS = 24 * 60 * 60 * 1000;

export interface RetentionResult {
    archived: number;
    ids: string[];
}

function retentionCutoff(): Date {
    return new Date(Date.now() - env.retentionDays * DAY_MS);
}

export async function countRetentionCandidates(): Promise<number> {
    return Item.countDocuments({
        itemType: 'FOUND',
        itemStatus: { $in: ['open', 'matched'] },
        deletedAt: null,
        archivedAt: null,
        createdAt: { $lt: retentionCutoff() },
    });
}

/**
 * Archives unclaimed FOUND items older than RETENTION_DAYS and informs the
 * reporters. Archived items leave public listings but remain for staff review.
 */
export async function runRetentionSweep(dryRun = false): Promise<RetentionResult> {
    const candidates = await Item.find({
        itemType: 'FOUND',
        itemStatus: { $in: ['open', 'matched'] },
        deletedAt: null,
        archivedAt: null,
        createdAt: { $lt: retentionCutoff() },
    }).select('_id reportedBy itemName reportRef');

    if (dryRun) {
        return { archived: candidates.length, ids: candidates.map((item) => item.id) };
    }

    for (const item of candidates) {
        item.archivedAt = new Date();
        await item.save();

        await createNotification({
            user: item.reportedBy,
            type: 'system',
            title: 'Unclaimed item archived',
            message: `The found item "${item.itemName}" (${item.reportRef}) has been archived after ${env.retentionDays} days without a successful claim. Contact the security office if you still need it.`,
            link: '/my-reports',
            item: item._id,
        });

        await logAudit({
            action: 'item.archived',
            targetType: 'Item',
            targetId: item.id,
            metadata: { reportRef: item.reportRef, itemName: item.itemName, retentionDays: env.retentionDays },
        });
    }

    if (candidates.length > 0) {
        logger.info({ archived: candidates.length }, 'Retention sweep archived unclaimed items');
    }

    return { archived: candidates.length, ids: candidates.map((item) => item.id) };
}
