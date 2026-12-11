import type { FilterQuery } from 'mongoose';
import type { Response } from 'express';
import { Claim, Item, ItemReturn, User, type IItemReturn } from '../models';
import { AppError, asyncHandler, buildMeta, parsePagination } from '../utils';
import type { AuthRequest } from '../middleware';
import { createNotification, generateRef, logAudit } from '../services';

const RETURN_POPULATE = [
    {
        path: 'item',
        select: 'reportRef itemName itemStatus images locationName eventDate',
    },
    { path: 'claim', select: 'claimRef status' },
    { path: 'returnedTo', select: 'fullName email phone' },
    { path: 'handledBy', select: 'fullName email role' },
    { path: 'collectedBy', select: 'fullName email role' },
];

function isStaff(user?: { role: string }): boolean {
    return user?.role === 'admin' || user?.role === 'security';
}

function withId(value: unknown) {
    if (!value || typeof value !== 'object') return value;
    const doc = value as { toObject?: () => Record<string, unknown>; id?: string; _id?: unknown };
    const plain = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
    const id = plain.id ?? (plain._id ? String(plain._id) : undefined);
    return id ? { ...plain, id } : plain;
}

function serializeReturn(itemReturn: IItemReturn) {
    return {
        id: itemReturn.id,
        returnRef: itemReturn.returnRef,
        status: itemReturn.status,
        collectionLocation: itemReturn.collectionLocation,
        scheduledDate: itemReturn.scheduledDate,
        completedAt: itemReturn.completedAt,
        notes: itemReturn.notes,
        history: itemReturn.history,
        createdAt: itemReturn.createdAt,
        item: withId(itemReturn.item),
        claim: withId(itemReturn.claim),
        returnedTo: withId(itemReturn.returnedTo),
        handledBy: withId(itemReturn.handledBy),
        collectedBy: withId(itemReturn.collectedBy),
        feedbackReference: itemReturn.feedbackReference ? String(itemReturn.feedbackReference) : undefined,
    };
}

export const createReturn = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const { claim: claimId, collectionLocation, scheduledDate, handledBy, notes } = req.body;
    const user = req.user!;

    const claim = await Claim.findById(claimId);
    if (!claim) throw new AppError(404, 'Claim not found');
    if (claim.status !== 'approved') {
        throw new AppError(400, 'Only approved claims can be scheduled for collection');
    }

    const existing = await ItemReturn.findOne({
        claim: claim._id,
        status: { $in: ['scheduled', 'ready_for_collection'] },
    });
    if (existing) throw new AppError(409, 'A collection is already scheduled for this claim');

    const item = await Item.findById(claim.item);
    if (!item) throw new AppError(404, 'Item not found');

    const officerId = handledBy || user.id;
    const officer = await User.findById(officerId);
    if (!officer || !isStaff(officer) || !officer.isActive) {
        throw new AppError(400, 'Select an active security officer');
    }

    const itemReturn = await ItemReturn.create({
        returnRef: await generateRef('return'),
        item: item._id,
        claim: claim._id,
        returnedTo: claim.claimant,
        handledBy: officer._id,
        collectionLocation,
        scheduledDate: new Date(scheduledDate),
        notes: notes || undefined,
        status: 'scheduled',
        history: [{ status: 'scheduled', at: new Date(), by: user.id as never, note: notes }],
    });

    item.assignedTo = officer._id;
    await item.save();

    const formattedDate = new Date(scheduledDate).toDateString();

    await createNotification({
        user: claim.claimant,
        type: 'item_ready_for_collection',
        title: 'Collection scheduled',
        message: `Collect "${item.itemName}" at ${collectionLocation} on ${formattedDate}. Reference: ${itemReturn.returnRef}.`,
        link: '/my-claims',
        item: item._id,
        claim: claim._id,
    });

    if (String(officer._id) !== user.id) {
        await createNotification({
            user: officer._id,
            type: 'system',
            title: 'Collection assigned to you',
            message: `You are handling the return of "${item.itemName}" (${itemReturn.returnRef}).`,
            link: '/security/returns',
            item: item._id,
            claim: claim._id,
        });
    }

    await logAudit({
        actor: user,
        action: 'return.scheduled',
        targetType: 'ItemReturn',
        targetId: itemReturn.id,
        metadata: { returnRef: itemReturn.returnRef, collectionLocation, scheduledDate },
        req,
    });

    const populated = await ItemReturn.findById(itemReturn.id).populate(RETURN_POPULATE);

    res.status(201).json({
        success: true,
        message: 'Collection scheduled',
        data: serializeReturn(populated!),
    });
});

export const listReturns = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const user = req.user!;
    const { status } = req.query as Record<string, string | undefined>;

    const filter: FilterQuery<IItemReturn> = {};
    if (!isStaff(user)) filter.returnedTo = user.id;
    if (status) filter.status = status;

    const { page, limit, skip } = parsePagination(req.query);
    const [returns, total] = await Promise.all([
        ItemReturn.find(filter).populate(RETURN_POPULATE).sort({ createdAt: -1 }).skip(skip).limit(limit),
        ItemReturn.countDocuments(filter),
    ]);

    res.json({
        success: true,
        data: returns.map(serializeReturn),
        meta: buildMeta(total, page, limit),
    });
});

export const updateReturnStatus = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const itemReturn = await ItemReturn.findById(req.params.id);
    if (!itemReturn) throw new AppError(404, 'Return record not found');
    if (itemReturn.status === 'completed') {
        throw new AppError(400, 'This return has already been completed');
    }

    const user = req.user!;
    const { status, notes } = req.body;

    itemReturn.status = status;
    if (notes) itemReturn.notes = notes;
    itemReturn.history.push({ status, at: new Date(), by: user.id as never, note: notes });
    await itemReturn.save();

    if (status === 'ready_for_collection') {
        await createNotification({
            user: itemReturn.returnedTo,
            type: 'item_ready_for_collection',
            title: 'Item ready for collection',
            message: `Your item is ready for collection at ${itemReturn.collectionLocation}. Reference: ${itemReturn.returnRef}.`,
            link: '/my-claims',
            item: itemReturn.item,
            claim: itemReturn.claim,
        });
    }

    if (status === 'cancelled') {
        await createNotification({
            user: itemReturn.returnedTo,
            type: 'system',
            title: 'Collection cancelled',
            message: `The collection for return ${itemReturn.returnRef} was cancelled. The security office will contact you.`,
            link: '/my-claims',
            item: itemReturn.item,
            claim: itemReturn.claim,
        });
    }

    await logAudit({
        actor: user,
        action: `return.${status}`,
        targetType: 'ItemReturn',
        targetId: itemReturn.id,
        metadata: { returnRef: itemReturn.returnRef },
        req,
    });

    const populated = await ItemReturn.findById(itemReturn.id).populate(RETURN_POPULATE);
    res.json({
        success: true,
        message: `Return marked as ${status.replace(/_/g, ' ')}`,
        data: serializeReturn(populated!),
    });
});

export const completeReturn = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const itemReturn = await ItemReturn.findById(req.params.id);
    if (!itemReturn) throw new AppError(404, 'Return record not found');
    if (itemReturn.status === 'completed') {
        throw new AppError(400, 'This return has already been completed');
    }
    if (itemReturn.status === 'cancelled') {
        throw new AppError(400, 'A cancelled return cannot be completed');
    }

    const user = req.user!;
    const { notes } = req.body;

    itemReturn.status = 'completed';
    itemReturn.completedAt = new Date();
    itemReturn.collectedBy = itemReturn.returnedTo;
    if (notes) itemReturn.notes = notes;
    itemReturn.history.push({
        status: 'completed',
        at: new Date(),
        by: user.id as never,
        note: notes,
    });
    await itemReturn.save();

    const item = await Item.findById(itemReturn.item);
    if (item) {
        item.itemStatus = 'returned';
        item.custodyStatus = 'released';
        await item.save();
    }

    const claim = await Claim.findById(itemReturn.claim);
    if (claim) {
        claim.status = 'completed';
        await claim.save();
    }

    await createNotification({
        user: itemReturn.returnedTo,
        type: 'return_completed',
        title: 'Item returned',
        message: `Your item has been returned. Return reference: ${itemReturn.returnRef}. Share how the process went by rating the service.`,
        link: `/feedback?return=${itemReturn.id}`,
        item: itemReturn.item,
        claim: itemReturn.claim,
    });

    if (item && String(item.reportedBy) !== String(itemReturn.returnedTo)) {
        await createNotification({
            user: item.reportedBy,
            type: 'return_completed',
            title: 'Item you found was returned',
            message: `"${item.itemName}" (${item.reportRef}) was successfully returned to its owner. Thank you.`,
            link: `/items/${item.id}`,
            item: item._id,
        });
    }

    await logAudit({
        actor: user,
        action: 'return.completed',
        targetType: 'ItemReturn',
        targetId: itemReturn.id,
        metadata: { returnRef: itemReturn.returnRef },
        req,
    });

    const populated = await ItemReturn.findById(itemReturn.id).populate(RETURN_POPULATE);
    res.json({
        success: true,
        message: 'Item return confirmed',
        data: serializeReturn(populated!),
    });
});
