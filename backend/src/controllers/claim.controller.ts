import path from 'path';
import type { FilterQuery } from 'mongoose';
import type { Response } from 'express';
import { Claim, Item, Message, User, type IClaim } from '../models';
import { AppError, asyncHandler, buildMeta, escapeRegex, parsePagination } from '../utils';
import { CLAIM_POPULATE, serializeClaim } from '../utils/serializers';
import { type AuthRequest } from '../middleware';
import {
    createNotification,
    generateRef,
    logAudit,
    notifyStaff,
    persistUploads,
    sendEvidenceFile,
} from '../services';

const CLAIMABLE_ITEM_STATUSES = ['open', 'matched', 'claim_pending'];
const ACTIVE_CLAIM_STATUSES = ['pending', 'under_review', 'approved', 'completed'];

function isStaff(user?: { role: string }): boolean {
    return user?.role === 'admin' || user?.role === 'security';
}

export const createClaim = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const { item: itemId, explanation, purchaseDate, privateDetails, additionalInfo } = req.body;
    const user = req.user!;

    const item = await Item.findById(itemId);
    if (!item) throw new AppError(404, 'Item not found');
    if (item.deletedAt || item.archivedAt) {
        throw new AppError(400, 'This item is no longer open for claims');
    }
    if (item.itemType !== 'FOUND') {
        throw new AppError(400, 'Claims can only be submitted for found items');
    }
    if (!CLAIMABLE_ITEM_STATUSES.includes(item.itemStatus)) {
        throw new AppError(400, 'This item is no longer open for claims');
    }
    if (String(item.reportedBy) === user.id) {
        throw new AppError(400, 'You reported this item, so you cannot claim it');
    }

    const existing = await Claim.findOne({
        item: item._id,
        claimant: user.id,
        status: { $in: ACTIVE_CLAIM_STATUSES },
    });
    if (existing) {
        throw new AppError(409, 'You already have an active claim for this item');
    }

    const files = (req.files as Express.Multer.File[] | undefined) ?? [];
    const evidenceUploads = await persistUploads('evidence', files);

    const claim = await Claim.create({
        claimRef: await generateRef('claim'),
        item: item._id,
        claimant: user.id,
        explanation,
        purchaseDate: purchaseDate ? new Date(purchaseDate) : undefined,
        privateDetails,
        additionalInfo: additionalInfo || undefined,
        evidenceImages: evidenceUploads.map((stored) => stored.filename),
        status: 'pending',
        submittedAt: new Date(),
    });

    item.itemStatus = 'claim_pending';
    await item.save();

    await createNotification({
        user: user.id,
        type: 'claim_submitted',
        title: 'Claim submitted',
        message: `Your claim ${claim.claimRef} for "${item.itemName}" has been sent for review.`,
        link: '/my-claims',
        item: item._id,
        claim: claim._id,
    });

    await notifyStaff({
        type: 'claim_submitted',
        title: 'New ownership claim',
        message: `${user.fullName} submitted a claim for "${item.itemName}" (${item.reportRef}).`,
        link: '/security/claims',
        item: item._id,
        claim: claim._id,
    });

    await logAudit({
        actor: user,
        action: 'claim.submitted',
        targetType: 'Claim',
        targetId: claim.id,
        metadata: { claimRef: claim.claimRef, reportRef: item.reportRef },
        req,
    });

    const populated = await Claim.findById(claim.id).select('+evidenceImages').populate(CLAIM_POPULATE);

    res.status(201).json({
        success: true,
        message: 'Claim submitted',
        data: serializeClaim(populated!.toObject(), user),
    });
});

export const getMyClaims = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const { status } = req.query as Record<string, string | undefined>;
    const filter: FilterQuery<IClaim> = { claimant: req.user?.id };
    if (status) filter.status = status;

    const { page, limit, skip } = parsePagination(req.query);
    const [claims, total] = await Promise.all([
        Claim.find(filter)
            .select('+privateDetails +evidenceImages')
            .populate(CLAIM_POPULATE)
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .lean(),
        Claim.countDocuments(filter),
    ]);

    res.json({
        success: true,
        data: claims.map((claim) => serializeClaim(claim, req.user!)),
        meta: buildMeta(total, page, limit),
    });
});

export const listClaims = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const { status, search } = req.query as Record<string, string | undefined>;
    const filter: FilterQuery<IClaim> = {};
    if (status) filter.status = status;

    if (search?.trim()) {
        const regex = new RegExp(escapeRegex(search.trim()), 'i');
        const matchingItems = await Item.find({
            $or: [{ itemName: regex }, { reportRef: regex }],
        })
            .select('_id')
            .lean();
        filter.$or = [{ claimRef: regex }, { item: { $in: matchingItems.map((item) => item._id) } }];
    }

    const { page, limit, skip } = parsePagination(req.query);
    const [claims, total] = await Promise.all([
        Claim.find(filter)
            .select('+privateDetails +evidenceImages')
            .populate(CLAIM_POPULATE)
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .lean(),
        Claim.countDocuments(filter),
    ]);

    res.json({
        success: true,
        data: claims.map((claim) => serializeClaim(claim, req.user!)),
        meta: buildMeta(total, page, limit),
    });
});

export const getClaimById = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const claim = await Claim.findById(req.params.id)
        .select('+privateDetails +evidenceImages')
        .populate(CLAIM_POPULATE)
        .lean();

    if (!claim) throw new AppError(404, 'Claim not found');

    const user = req.user!;
    if (String(claim.claimant._id ?? claim.claimant) !== user.id && !isStaff(user)) {
        throw new AppError(403, 'You do not have access to this claim');
    }

    res.json({ success: true, data: serializeClaim(claim, user) });
});

export const reviewClaim = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const claim = await Claim.findById(req.params.id).select('+evidenceImages');
    if (!claim) throw new AppError(404, 'Claim not found');
    if (claim.status === 'completed') {
        throw new AppError(400, 'This claim has already been completed');
    }

    const user = req.user!;
    const { status, reason, infoRequest } = req.body;
    const item = await Item.findById(claim.item);
    if (!item) throw new AppError(404, 'The claimed item no longer exists');

    if (status === 'under_review') {
        claim.status = 'under_review';
        if (infoRequest) {
            claim.infoRequest = infoRequest;
            claim.infoRequestedAt = new Date();
        }
        claim.reviewedBy = user.id as unknown as typeof claim.reviewedBy;
        claim.reviewedAt = new Date();
        if (reason) claim.reviewReason = reason;

        await createNotification({
            user: claim.claimant,
            type: infoRequest ? 'claim_info_requested' : 'claim_under_review',
            title: infoRequest ? 'More information requested' : 'Claim under review',
            message: infoRequest
                ? `The security office asked for more information about your claim ${claim.claimRef}: "${infoRequest}"`
                : `Your claim ${claim.claimRef} for "${item.itemName}" is now under review.`,
            link: '/my-claims',
            item: item._id,
            claim: claim._id,
        });
    }

    if (status === 'approved') {
        const otherApproved = await Claim.exists({
            item: item._id,
            status: 'approved',
            _id: { $ne: claim._id },
        });
        if (otherApproved) {
            throw new AppError(409, 'Another claim for this item has already been approved');
        }

        claim.status = 'approved';
        claim.reviewReason = reason;
        claim.reviewedBy = user.id as unknown as typeof claim.reviewedBy;
        claim.reviewedAt = new Date();

        item.itemStatus = 'approved';
        if (!item.assignedTo) item.assignedTo = user.id as unknown as typeof item.assignedTo;
        await item.save();

        const competing = await Claim.find({
            item: item._id,
            _id: { $ne: claim._id },
            status: { $in: ['pending', 'under_review'] },
        });

        for (const other of competing) {
            other.status = 'rejected';
            other.reviewReason = 'Another claim for this item was approved.';
            other.reviewedBy = user.id as unknown as typeof other.reviewedBy;
            other.reviewedAt = new Date();
            await other.save();

            await createNotification({
                user: other.claimant,
                type: 'claim_rejected',
                title: 'Claim not approved',
                message: `Your claim ${other.claimRef} for "${item.itemName}" was not approved. ${other.reviewReason}`,
                link: '/my-claims',
                item: item._id,
                claim: other._id,
            });
        }

        await createNotification({
            user: claim.claimant,
            type: 'claim_approved',
            title: 'Claim approved',
            message: `Your claim ${claim.claimRef} for "${item.itemName}" was approved. Collection will be scheduled shortly.`,
            link: '/my-claims',
            item: item._id,
            claim: claim._id,
        });
    }

    if (status === 'rejected') {
        claim.status = 'rejected';
        claim.reviewReason = reason;
        claim.reviewedBy = user.id as unknown as typeof claim.reviewedBy;
        claim.reviewedAt = new Date();

        if (item.itemStatus === 'claim_pending') {
            const otherActive = await Claim.exists({
                item: item._id,
                status: { $in: ['pending', 'under_review', 'approved'] },
            });
            if (!otherActive) {
                item.itemStatus = 'open';
                await item.save();
            }
        }

        await createNotification({
            user: claim.claimant,
            type: 'claim_rejected',
            title: 'Claim not approved',
            message: `Your claim ${claim.claimRef} for "${item.itemName}" was not approved. Reason: ${reason}`,
            link: '/my-claims',
            item: item._id,
            claim: claim._id,
        });
    }

    await claim.save();

    await logAudit({
        actor: user,
        action: `claim.${status}`,
        targetType: 'Claim',
        targetId: claim.id,
        metadata: { claimRef: claim.claimRef, reason },
        req,
    });

    const populated = await Claim.findById(claim.id)
        .select('+privateDetails +evidenceImages')
        .populate(CLAIM_POPULATE);

    res.json({
        success: true,
        message: `Claim marked as ${status.replace(/_/g, ' ')}`,
        data: serializeClaim(populated!.toObject(), user),
    });
});

export const respondToInfoRequest = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const claim = await Claim.findById(req.params.id);
    if (!claim) throw new AppError(404, 'Claim not found');

    const user = req.user!;
    if (String(claim.claimant) !== user.id) {
        throw new AppError(403, 'Only the claimant can respond to an information request');
    }
    if (!claim.infoRequest) {
        throw new AppError(400, 'No information has been requested for this claim');
    }

    claim.infoResponse = req.body.response;
    claim.infoRespondedAt = new Date();
    await claim.save();

    if (claim.reviewedBy) {
        await createNotification({
            user: claim.reviewedBy,
            type: 'claim_under_review',
            title: 'Claim information received',
            message: `${user.fullName} responded to your information request for claim ${claim.claimRef}.`,
            link: '/security/claims',
            item: claim.item,
            claim: claim._id,
        });
    }

    const populated = await Claim.findById(claim.id)
        .select('+privateDetails +evidenceImages')
        .populate(CLAIM_POPULATE);

    res.json({
        success: true,
        message: 'Response sent',
        data: serializeClaim(populated!.toObject(), user),
    });
});

export const getEvidenceFile = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const claim = await Claim.findById(req.params.id).select('+evidenceImages');
    if (!claim) throw new AppError(404, 'Claim not found');

    const user = req.user!;
    if (String(claim.claimant) !== user.id && !isStaff(user)) {
        throw new AppError(403, 'You do not have access to this evidence');
    }

    const filename = path.basename(req.params.filename);
    if (!claim.evidenceImages.includes(filename)) {
        throw new AppError(404, 'Evidence file not found');
    }

    if (isStaff(user)) {
        await logAudit({
            actor: user,
            action: 'claim.evidence_accessed',
            targetType: 'Claim',
            targetId: claim.id,
            metadata: { claimRef: claim.claimRef, filename },
            req,
        });
    }

    await sendEvidenceFile(res, filename);
});

const MESSAGING_STATUSES = ['pending', 'under_review', 'approved', 'completed'];

function canUseThread(
    claim: { claimant: unknown },
    user: { id: string; role: string }
): boolean {
    return String(claim.claimant) === user.id || isStaff(user);
}

export const listClaimMessages = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const claim = await Claim.findById(req.params.id);
    if (!claim) throw new AppError(404, 'Claim not found');

    const user = req.user!;
    if (!canUseThread(claim, user)) {
        throw new AppError(403, 'You do not have access to this conversation');
    }

    const messages = await Message.find({ claim: claim._id })
        .sort({ createdAt: 1 })
        .limit(500)
        .populate('sender', 'fullName role');

    res.json({
        success: true,
        data: messages.map((message) => {
            const sender = message.sender as unknown as { id: string; fullName: string; role: string };
            return {
                id: message.id,
                body: message.body,
                mine: String(message.sender) === user.id,
                senderName: sender?.fullName ?? 'Unknown',
                senderRole: sender?.role ?? 'user',
                createdAt: message.createdAt,
            };
        }),
    });
});

export const postClaimMessage = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const claim = await Claim.findById(req.params.id);
    if (!claim) throw new AppError(404, 'Claim not found');

    const user = req.user!;
    if (!canUseThread(claim, user)) {
        throw new AppError(403, 'You do not have access to this conversation');
    }
    if (!MESSAGING_STATUSES.includes(claim.status)) {
        throw new AppError(400, 'This claim is closed; messaging is no longer available');
    }

    const body = String(req.body.message ?? req.body.body ?? '').trim();
    if (body.length < 2 || body.length > 1000) {
        throw new AppError(400, 'Message must be between 2 and 1000 characters');
    }
    if (/[\w.+-]+@[\w-]+\.[\w.]+/.test(body) || /(?:\+?\d[\d\s-]{7,})/.test(body)) {
        throw new AppError(
            400,
            'For your privacy, do not share phone numbers or email addresses in the thread'
        );
    }

    const message = await Message.create({ claim: claim._id, sender: user.id, body });

    const counterpartId = String(claim.claimant) === user.id ? undefined : claim.claimant;
    if (counterpartId) {
        await createNotification({
            user: counterpartId,
            type: 'system',
            title: 'New message about your claim',
            message: `${user.fullName} replied in the conversation for ${claim.claimRef}.`,
            link: '/my-claims',
            claim: claim._id,
        });
    } else {
        await notifyStaff({
            type: 'system',
            title: 'Claim conversation updated',
            message: `${user.fullName} sent a message in ${claim.claimRef}.`,
            link: '/security/claims',
            claim: claim._id,
        });
    }

    res.status(201).json({
        success: true,
        data: {
            id: message.id,
            body: message.body,
            mine: true,
            senderName: user.fullName,
            senderRole: user.role,
            createdAt: message.createdAt,
        },
    });
});
