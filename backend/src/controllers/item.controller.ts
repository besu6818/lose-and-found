import mongoose, { type FilterQuery } from 'mongoose';
import type { Response } from 'express';
import { PUBLIC_ITEM_STATUSES } from '../config/constants';
import { Category, Claim, Item, Location, Match, User, type IItem } from '../models';
import {
    AppError,
    asyncHandler,
    buildMeta,
    escapeRegex,
    parseOptionalDate,
    parsePagination,
    toBool,
} from '../utils';
import { ITEM_POPULATE, serializeItem } from '../utils/serializers';
import { type AuthRequest } from '../middleware';
import { persistUploads } from '../services/storage.service';
import { expandSearchTerms } from '../utils/search';
import {
    analyzeImageBuffer,
    createNotification,
    generateQrToken,
    generateRef,
    logAudit,
    notifyStaff,
    runMatchingForFoundItem,
    runMatchingForLostItem,
} from '../services';

const EDITABLE_STATUSES = ['open', 'matched'];

function isStaff(user?: { role: string }): boolean {
    return user?.role === 'admin' || user?.role === 'security';
}

async function loadSerializedItem(id: string, user?: AuthRequest['user']) {
    const item = await Item.findById(id).select('+privateDetails').populate(ITEM_POPULATE);
    if (!item) throw new AppError(404, 'Item not found');
    return serializeItem(item.toObject(), user);
}

async function attachAiAnalysis(item: IItem, files?: Express.Multer.File[]): Promise<void> {
    const first = files?.[0];
    if (!first) return;
    const analysis = await analyzeImageBuffer(first.buffer, first.originalname);
    if (!analysis) return;
    item.ai = {
        engine: analysis.engine,
        tags: analysis.tags,
        colors: analysis.colors,
        caption: analysis.caption,
        dhash: analysis.dhash,
        colorProfile: analysis.colorProfile,
        analyzedAt: new Date(),
    };
    if (analysis.text) item.ocrText = analysis.text.slice(0, 2000);
    await item.save();
}

export const createLostItem = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const {
        itemName,
        category,
        description,
        color,
        brand,
        eventDate,
        location,
        privateDetails,
        contactPreference,
    } = req.body;

    const [categoryDoc, locationDoc] = await Promise.all([
        Category.findById(category),
        Location.findById(location),
    ]);
    if (!categoryDoc) throw new AppError(400, 'Selected category does not exist');
    if (!locationDoc) throw new AppError(400, 'Selected location does not exist');

    const item = await Item.create({
        reportRef: await generateRef('item'),
        itemType: 'LOST',
        itemName,
        category: categoryDoc._id,
        description,
        color,
        brand: brand || undefined,
        images: (await persistUploads('items', req.files as Express.Multer.File[])).map(
            (stored) => stored.url
        ),
        location: locationDoc._id,
        locationName: locationDoc.name,
        eventDate: new Date(eventDate),
        reportedBy: req.user?.id,
        contactPreference: contactPreference || 'in_app',
        privateDetails: privateDetails || undefined,
        itemStatus: 'open',
    });

    await attachAiAnalysis(item, req.files as Express.Multer.File[] | undefined);

    const matchesCreated = await runMatchingForLostItem(item.id);

    await createNotification({
        user: item.reportedBy,
        type: 'report_submitted',
        title: 'Lost item report submitted',
        message: `Your report ${item.reportRef} for "${item.itemName}" has been recorded.`,
        link: `/items/${item.id}`,
        item: item._id,
    });

    res.status(201).json({
        success: true,
        message: 'Lost item report submitted',
        data: { item: await loadSerializedItem(item.id, req.user), matchesCreated },
    });
});

export const createFoundItem = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const {
        itemName,
        category,
        description,
        color,
        brand,
        eventDate,
        location,
        privateDetails,
        itemCondition,
        custodyLocation,
    } = req.body;

    const [categoryDoc, locationDoc] = await Promise.all([
        Category.findById(category),
        Location.findById(location),
    ]);
    if (!categoryDoc) throw new AppError(400, 'Selected category does not exist');
    if (!locationDoc) throw new AppError(400, 'Selected location does not exist');

    const handedToSecurity = toBool(req.body.handedToSecurity);
    const initialCustodyStatus = handedToSecurity ? 'security_office' : 'with_finder';
    const initialCustodyLocation =
        custodyLocation || (handedToSecurity ? 'Security Office' : 'With the finder');

    const item = await Item.create({
        reportRef: await generateRef('item'),
        itemType: 'FOUND',
        itemName,
        category: categoryDoc._id,
        description,
        color,
        brand: brand || undefined,
        images: (await persistUploads('items', req.files as Express.Multer.File[])).map(
            (stored) => stored.url
        ),
        location: locationDoc._id,
        locationName: locationDoc.name,
        eventDate: new Date(eventDate),
        reportedBy: req.user?.id,
        privateDetails: privateDetails || undefined,
        itemCondition: itemCondition || undefined,
        handedToSecurity,
        custodyStatus: initialCustodyStatus,
        custodyLocation: initialCustodyLocation,
        custodyHistory: [
            {
                custodyStatus: initialCustodyStatus,
                custodyLocation: initialCustodyLocation,
                actor: req.user?.id,
                actorName: req.user?.fullName,
                note: 'Found item registered',
                createdAt: new Date(),
            },
        ],
        qrToken: generateQrToken(),
        itemStatus: 'open',
    });

    await attachAiAnalysis(item, req.files as Express.Multer.File[] | undefined);

    const matchesCreated = await runMatchingForFoundItem(item.id);

    await createNotification({
        user: item.reportedBy,
        type: 'report_submitted',
        title: 'Found item report submitted',
        message: `Thank you. Your report ${item.reportRef} for "${item.itemName}" is now listed.`,
        link: `/items/${item.id}`,
        item: item._id,
    });

    if (handedToSecurity) {
        await notifyStaff({
            type: 'system',
            title: 'Found item handed to security',
            message: `${item.itemName} (${item.reportRef}) was handed to the security office by ${req.user?.fullName}.`,
            link: `/items/${item.id}`,
            item: item._id,
        });
    }

    res.status(201).json({
        success: true,
        message: 'Found item report submitted',
        data: { item: await loadSerializedItem(item.id, req.user), matchesCreated },
    });
});

export const listItems = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const { type, category, location, status, search, sort, dateFrom, dateTo, custodyStatus, assignedTo } =
        req.query as Record<string, string | undefined>;
    const staff = isStaff(req.user);

    const filter: FilterQuery<IItem> = {};

    if (!req.user) {
        filter.itemType = 'FOUND';
        filter.itemStatus = { $in: PUBLIC_ITEM_STATUSES };
    } else {
        if (type === 'LOST' || type === 'FOUND') filter.itemType = type;
        if (status) {
            filter.itemStatus = status;
        } else if (!staff || !toBool(req.query.includeClosed)) {
            filter.itemStatus = { $nin: ['withdrawn', 'closed'] };
        }
    }

    if (category && mongoose.isValidObjectId(category)) filter.category = category;
    if (location && mongoose.isValidObjectId(location)) filter.location = location;

    const showDeleted = staff && toBool(req.query.includeDeleted);
    const showArchived = staff && toBool(req.query.includeArchived);
    if (!showDeleted) filter.deletedAt = null;
    if (!showArchived) filter.archivedAt = null;

    if (search?.trim()) {
        filter.$text = { $search: expandSearchTerms(search.trim()) };
    }

    const from = parseOptionalDate(dateFrom);
    const to = parseOptionalDate(dateTo);
    if (from || to) {
        filter.eventDate = {
            ...(from ? { $gte: from } : {}),
            ...(to ? { $lte: new Date(to.setHours(23, 59, 59, 999)) } : {}),
        };
    }

    if (toBool(req.query.suspicious)) {
        if (!staff) throw new AppError(403, 'Only staff can review suspicious reports');
        filter.isSuspicious = true;
    }

    if (custodyStatus) {
        if (!staff) throw new AppError(403, 'Only staff can filter by custody status');
        filter.custodyStatus = custodyStatus;
    }

    if (assignedTo) {
        if (!staff) throw new AppError(403, 'Only staff can filter by assigned officer');
        filter.assignedTo = assignedTo === 'me' ? req.user!.id : assignedTo;
    }

    const { page, limit, skip } = parsePagination(req.query);
    const sortSpec: Record<string, 1 | -1> = sort === 'oldest' ? { createdAt: 1 } : { createdAt: -1 };

    const [items, total] = await Promise.all([
        Item.find(filter)
            .populate(ITEM_POPULATE)
            .sort(sortSpec)
            .skip(skip)
            .limit(limit)
            .lean(),
        Item.countDocuments(filter),
    ]);

    res.json({
        success: true,
        data: items.map((item) => serializeItem(item, req.user)),
        meta: buildMeta(total, page, limit),
    });
});

export const getMyItems = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const { type, status, search } = req.query as Record<string, string | undefined>;

    const filter: FilterQuery<IItem> = { reportedBy: req.user?.id, deletedAt: null };
    if (type === 'LOST' || type === 'FOUND') filter.itemType = type;
    if (status) filter.itemStatus = status;
    if (search?.trim()) {
        filter.$text = { $search: expandSearchTerms(search.trim()) };
    }

    const { page, limit, skip } = parsePagination(req.query);
    const [items, total] = await Promise.all([
        Item.find(filter)
            .select('+privateDetails')
            .populate(ITEM_POPULATE)
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .lean(),
        Item.countDocuments(filter),
    ]);

    res.json({
        success: true,
        data: items.map((item) => serializeItem(item, req.user)),
        meta: buildMeta(total, page, limit),
    });
});

export const getItemById = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const { id } = req.params;
    const query = mongoose.isValidObjectId(id) ? { _id: id } : { reportRef: id.toUpperCase() };

    const item = await Item.findOne({ ...query, deletedAt: null })
        .select('+privateDetails')
        .populate(ITEM_POPULATE)
        .lean();
    if (!item) throw new AppError(404, 'Item not found');

    if (!req.user && item.itemType === 'LOST') {
        throw new AppError(401, 'Sign in to view lost item reports');
    }
    if (!req.user && (!PUBLIC_ITEM_STATUSES.includes(item.itemStatus) || item.archivedAt)) {
        throw new AppError(404, 'Item not found');
    }

    res.json({ success: true, data: serializeItem(item, req.user) });
});

export const updateItem = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const item = await Item.findById(req.params.id).select('+privateDetails');
    if (!item) throw new AppError(404, 'Item not found');

    const user = req.user!;
    const owner = String(item.reportedBy) === user.id;
    const staff = isStaff(user);

    if (!owner && !staff) throw new AppError(403, 'You cannot update this report');

    if (owner && !staff) {
        if (!EDITABLE_STATUSES.includes(item.itemStatus)) {
            throw new AppError(400, 'This report can no longer be edited');
        }
        const activeClaim = await Claim.exists({
            item: item._id,
            status: { $in: ['pending', 'under_review', 'approved', 'completed'] },
        });
        if (activeClaim) {
            throw new AppError(400, 'This report cannot be edited while a claim is in progress');
        }
    }

    const body = req.body;
    if (body.itemName !== undefined) item.itemName = body.itemName;
    if (body.description !== undefined) item.description = body.description;
    if (body.color !== undefined) item.color = body.color;
    if (body.brand !== undefined) item.brand = body.brand || undefined;
    if (body.eventDate !== undefined) item.eventDate = new Date(body.eventDate);
    if (body.privateDetails !== undefined) item.privateDetails = body.privateDetails || undefined;
    if (body.contactPreference !== undefined) item.contactPreference = body.contactPreference;
    if (body.itemCondition !== undefined) item.itemCondition = body.itemCondition || undefined;
    if (body.custodyLocation !== undefined) item.custodyLocation = body.custodyLocation || undefined;

    if (body.category) {
        const categoryDoc = await Category.findById(body.category);
        if (!categoryDoc) throw new AppError(400, 'Selected category does not exist');
        item.category = categoryDoc._id;
    }

    if (body.location) {
        const locationDoc = await Location.findById(body.location);
        if (!locationDoc) throw new AppError(400, 'Selected location does not exist');
        item.location = locationDoc._id;
        item.locationName = locationDoc.name;
    }

    if (body.handedToSecurity !== undefined) {
        item.handedToSecurity = toBool(body.handedToSecurity);
        if (item.custodyStatus !== 'released') {
            item.custodyStatus = item.handedToSecurity ? 'security_office' : 'with_finder';
        }
    }

    if (body.custodyStatus !== undefined) {
        if (!staff) throw new AppError(403, 'Only staff can change the custody status');
        if (item.custodyStatus !== body.custodyStatus) {
            item.custodyStatus = body.custodyStatus;
            item.custodyHistory.push({
                custodyStatus: item.custodyStatus,
                custodyLocation: item.custodyLocation,
                assignedTo: item.assignedTo,
                note: 'Custody updated via report edit',
                actor: req.user?.id as unknown as typeof item.reportedBy,
                actorName: req.user?.fullName,
                createdAt: new Date(),
            });
        }
    }

    if (body.itemStatus !== undefined) {
        if (!staff) throw new AppError(403, 'Only staff can change the item status');
        item.itemStatus = body.itemStatus;
    }

    await item.save();

    if (item.itemType === 'LOST' && EDITABLE_STATUSES.includes(item.itemStatus)) {
        await runMatchingForLostItem(item.id);
    }

    if (staff) {
        await logAudit({
            actor: user,
            action: 'item.updated',
            targetType: 'Item',
            targetId: item.id,
            metadata: { reportRef: item.reportRef },
            req,
        });
    }

    res.json({
        success: true,
        message: 'Report updated',
        data: await loadSerializedItem(item.id, user),
    });
});

export const withdrawItem = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const item = await Item.findById(req.params.id);
    if (!item) throw new AppError(404, 'Item not found');

    const user = req.user!;
    const owner = String(item.reportedBy) === user.id;
    if (!owner && user.role !== 'admin') {
        throw new AppError(403, 'You cannot withdraw this report');
    }
    if (!EDITABLE_STATUSES.includes(item.itemStatus)) {
        throw new AppError(400, 'Only open reports can be withdrawn');
    }

    const activeClaim = await Claim.exists({
        item: item._id,
        status: { $in: ['pending', 'under_review', 'approved', 'completed'] },
    });
    if (activeClaim) {
        throw new AppError(400, 'This report cannot be withdrawn while a claim is in progress');
    }

    item.itemStatus = 'withdrawn';
    await item.save();
    await Match.deleteMany({ $or: [{ lostItem: item._id }, { foundItem: item._id }] });

    await createNotification({
        user: item.reportedBy,
        type: 'system',
        title: 'Report withdrawn',
        message: `Your report ${item.reportRef} for "${item.itemName}" has been withdrawn.`,
        link: '/my-reports',
        item: item._id,
    });

    await logAudit({
        actor: user,
        action: 'item.withdrawn',
        targetType: 'Item',
        targetId: item.id,
        metadata: { reportRef: item.reportRef },
        req,
    });

    res.json({ success: true, message: 'Report withdrawn', data: await loadSerializedItem(item.id, user) });
});

export const deleteItem = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const item = await Item.findById(req.params.id);
    if (!item) throw new AppError(404, 'Item not found');

    const claimCount = await Claim.countDocuments({ item: item._id });
    if (claimCount > 0) {
        throw new AppError(
            409,
            'This item has claims attached. Close the item instead of deleting it.'
        );
    }

    await Match.deleteMany({ $or: [{ lostItem: item._id }, { foundItem: item._id }] });
    item.deletedAt = new Date();
    await item.save();

    await logAudit({
        actor: req.user,
        action: 'item.deleted',
        targetType: 'Item',
        targetId: item.id,
        metadata: { reportRef: item.reportRef, itemName: item.itemName },
        req,
    });

    res.json({ success: true, message: 'Item deleted' });
});

export const restoreItem = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const item = await Item.findById(req.params.id);
    if (!item) throw new AppError(404, 'Item not found');
    if (!item.deletedAt) throw new AppError(400, 'This item is not in the trash');

    item.set('deletedAt', undefined);
    await item.save();

    await logAudit({
        actor: req.user,
        action: 'item.restored',
        targetType: 'Item',
        targetId: item.id,
        metadata: { reportRef: item.reportRef, itemName: item.itemName },
        req,
    });

    res.json({ success: true, message: 'Item restored', data: await loadSerializedItem(item.id, req.user) });
});

export const updateCustody = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const item = await Item.findById(req.params.id);
    if (!item) throw new AppError(404, 'Item not found');
    if (item.itemType !== 'FOUND') throw new AppError(400, 'Custody applies to found items only');

    const { custodyStatus, custodyLocation, assignedTo, note } = req.body;
    const previousStatus = item.custodyStatus;
    const previousLocation = item.custodyLocation ?? '';
    const previousAssignee = item.assignedTo ? String(item.assignedTo) : '';

    item.custodyStatus = custodyStatus;
    if (custodyLocation !== undefined) item.custodyLocation = custodyLocation || undefined;
    item.handedToSecurity = ['handed_to_security', 'security_office', 'released'].includes(custodyStatus);

    let assignedName: string | undefined;
    if (assignedTo) {
        const officer = await User.findById(assignedTo);
        if (!officer || !isStaff(officer)) throw new AppError(400, 'Select a valid security officer');
        item.assignedTo = officer._id;
        assignedName = officer.fullName;

        if (previousAssignee !== String(officer._id)) {
            await createNotification({
                user: officer._id,
                type: 'system',
                title: 'Item assigned to you',
                message: `${item.itemName} (${item.reportRef}) is now in your custody.`,
                link: `/items/${item.id}`,
                item: item._id,
            });
        }
    }

    const changed =
        previousStatus !== custodyStatus ||
        previousLocation !== (item.custodyLocation ?? '') ||
        (Boolean(assignedTo) && previousAssignee !== String(assignedTo));

    if (changed) {
        item.custodyHistory.push({
            custodyStatus: item.custodyStatus,
            custodyLocation: item.custodyLocation,
            assignedTo: item.assignedTo,
            assignedToName: assignedName,
            note: note || undefined,
            actor: req.user?.id as unknown as typeof item.reportedBy,
            actorName: req.user?.fullName,
            createdAt: new Date(),
        });
    }

    await item.save();

    await createNotification({
        user: item.reportedBy,
        type: 'system',
        title: 'Custody status updated',
        message: `The custody status of ${item.itemName} (${item.reportRef}) is now "${custodyStatus.replace(/_/g, ' ')}".`,
        link: `/items/${item.id}`,
        item: item._id,
    });

    await logAudit({
        actor: req.user,
        action: 'item.custody_updated',
        targetType: 'Item',
        targetId: item.id,
        metadata: { custodyStatus, assignedTo, note },
        req,
    });

    res.json({
        success: true,
        message: 'Custody status updated',
        data: await loadSerializedItem(item.id, req.user),
    });
});

export const getCustodyHistory = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const item = await Item.findById(req.params.id).select('custodyHistory');
    if (!item) throw new AppError(404, 'Item not found');

    const history = [...item.custodyHistory]
        .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
        .map((entry) => ({
            id: String(entry._id ?? ''),
            custodyStatus: entry.custodyStatus,
            custodyLocation: entry.custodyLocation,
            assignedTo: entry.assignedTo ? String(entry.assignedTo) : undefined,
            assignedToName: entry.assignedToName,
            note: entry.note,
            actor: entry.actor ? String(entry.actor) : undefined,
            actorName: entry.actorName,
            createdAt: entry.createdAt,
        }));

    res.json({ success: true, data: history });
});

export const assignItem = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const item = await Item.findById(req.params.id);
    if (!item) throw new AppError(404, 'Item not found');

    const officer = await User.findById(req.body.officerId);
    if (!officer || !isStaff(officer) || !officer.isActive) {
        throw new AppError(400, 'Select an active security officer');
    }

    item.assignedTo = officer._id;
    if (item.itemType === 'FOUND') {
        item.custodyHistory.push({
            custodyStatus: item.custodyStatus,
            custodyLocation: item.custodyLocation,
            assignedTo: officer._id,
            assignedToName: officer.fullName,
            note: 'Assigned to officer',
            actor: req.user?.id as unknown as typeof item.reportedBy,
            actorName: req.user?.fullName,
            createdAt: new Date(),
        });
    }
    await item.save();

    await createNotification({
        user: officer._id,
        type: 'system',
        title: 'Item assigned to you',
        message: `${item.itemName} (${item.reportRef}) has been assigned to you.`,
        link: `/items/${item.id}`,
        item: item._id,
    });

    await logAudit({
        actor: req.user,
        action: 'item.assigned',
        targetType: 'Item',
        targetId: item.id,
        metadata: { officerId: officer.id, officerName: officer.fullName },
        req,
    });

    res.json({
        success: true,
        message: `Assigned to ${officer.fullName}`,
        data: await loadSerializedItem(item.id, req.user),
    });
});

export const flagItem = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const item = await Item.findById(req.params.id);
    if (!item) throw new AppError(404, 'Item not found');

    const isSuspicious = toBool(req.body.isSuspicious);
    item.isSuspicious = isSuspicious;
    item.flagReason = isSuspicious ? req.body.flagReason || undefined : undefined;
    item.flaggedBy = isSuspicious ? (req.user?.id as unknown as typeof item.flaggedBy) : undefined;
    await item.save();

    if (isSuspicious) {
        await notifyStaff({
            type: 'system',
            title: 'Suspicious report flagged',
            message: `${item.itemName} (${item.reportRef}) was flagged for review.`,
            link: `/admin/items?suspicious=true`,
            item: item._id,
        });
    }

    await logAudit({
        actor: req.user,
        action: isSuspicious ? 'item.flagged' : 'item.unflagged',
        targetType: 'Item',
        targetId: item.id,
        metadata: { reason: item.flagReason },
        req,
    });

    res.json({
        success: true,
        message: isSuspicious ? 'Report flagged for review' : 'Flag removed',
        data: await loadSerializedItem(item.id, req.user),
    });
});
