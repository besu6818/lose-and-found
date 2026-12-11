import type { FilterQuery } from 'mongoose';
import type { Response } from 'express';
import { Item, Match, type IMatch } from '../models';
import { AppError, asyncHandler, buildMeta, parsePagination } from '../utils';
import { ITEM_POPULATE, serializeItem, type ItemLike } from '../utils/serializers';
import type { AuthRequest } from '../middleware';
import {
    logAudit,
    runMatchingForAllOpenLostItems,
    runMatchingForFoundItem,
    runMatchingForLostItem,
} from '../services';

function isStaff(user?: { role: string }): boolean {
    return user?.role === 'admin' || user?.role === 'security';
}

export const listMatches = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const user = req.user!;
    const { status, minScore } = req.query as Record<string, string | undefined>;

    const filter: FilterQuery<IMatch> = {};

    if (!isStaff(user)) {
        const myItems = await Item.find({ reportedBy: user.id }).select('_id').lean();
        const ids = myItems.map((item) => item._id);
        filter.$or = [{ lostItem: { $in: ids } }, { foundItem: { $in: ids } }];
    }

    if (status) filter.matchStatus = status;
    if (minScore) filter.matchScore = { $gte: Number(minScore) || 0 };

    const { page, limit, skip } = parsePagination(req.query);

    const [matches, total] = await Promise.all([
        Match.find(filter)
            .populate({ path: 'lostItem', populate: ITEM_POPULATE })
            .populate({ path: 'foundItem', populate: ITEM_POPULATE })
            .sort({ matchScore: -1, createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .lean(),
        Match.countDocuments(filter),
    ]);

    const data = matches
        .filter((match) => match.lostItem && match.foundItem)
        .map((match) => ({
            id: String(match._id),
            matchScore: match.matchScore,
            metadataScore: match.metadataScore ?? match.matchScore,
            imageSimilarityScore: match.imageSimilarityScore,
            combinedScore: match.combinedScore ?? match.matchScore,
            matchingFactors: match.matchingFactors,
            matchStatus: match.matchStatus,
            dismissReason: match.dismissReason,
            createdAt: match.createdAt,
            lostItem: serializeItem(match.lostItem as unknown as ItemLike, user),
            foundItem: serializeItem(match.foundItem as unknown as ItemLike, user),
        }));

    res.json({ success: true, data, meta: buildMeta(total, page, limit) });
});

export const runMatching = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const user = req.user!;
    const { lostItemId, foundItemId } = req.body as {
        lostItemId?: string;
        foundItemId?: string;
    };

    if (lostItemId) {
        const item = await Item.findById(lostItemId);
        if (!item) throw new AppError(404, 'Lost item not found');
        if (item.itemType !== 'LOST') throw new AppError(400, 'This is not a lost item report');
        if (String(item.reportedBy) !== user.id && !isStaff(user)) {
            throw new AppError(403, 'You can only run matching for your own reports');
        }

        const created = await runMatchingForLostItem(item.id);
        res.json({
            success: true,
            message: created === 0 ? 'No new matches found' : `${created} new match(es) found`,
            data: { created },
        });
        return;
    }

    if (foundItemId) {
        const item = await Item.findById(foundItemId);
        if (!item) throw new AppError(404, 'Found item not found');
        if (item.itemType !== 'FOUND') throw new AppError(400, 'This is not a found item report');
        if (String(item.reportedBy) !== user.id && !isStaff(user)) {
            throw new AppError(403, 'You can only run matching for your own reports');
        }

        const created = await runMatchingForFoundItem(item.id);
        res.json({
            success: true,
            message: created === 0 ? 'No new matches found' : `${created} new match(es) found`,
            data: { created },
        });
        return;
    }

    if (!isStaff(user)) {
        throw new AppError(403, 'Only staff can run matching across the whole system');
    }

    const created = await runMatchingForAllOpenLostItems();
    await logAudit({
        actor: user,
        action: 'match.run_all',
        targetType: 'Match',
        metadata: { created },
        req,
    });

    res.json({
        success: true,
        message: created === 0 ? 'No new matches found' : `${created} new match(es) found`,
        data: { created },
    });
});

export const dismissMatch = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const user = req.user!;
    const match = await Match.findById(req.params.id).populate('lostItem', 'reportedBy');
    if (!match) throw new AppError(404, 'Match not found');

    const lostItem = match.lostItem as unknown as { reportedBy: unknown };
    const ownsLostItem = String(lostItem?.reportedBy) === user.id;
    if (!ownsLostItem && !isStaff(user)) {
        throw new AppError(403, 'You can only dismiss suggestions for your own lost items');
    }

    match.matchStatus = 'dismissed';
    match.dismissedBy = user.id as unknown as typeof match.dismissedBy;
    match.dismissReason = req.body?.reason || undefined;
    await match.save();

    res.json({ success: true, message: 'Suggestion marked as incorrect', data: match });
});
