import bcrypt from 'bcryptjs';
import { Types, type FilterQuery, type Model } from 'mongoose';
import type { Response } from 'express';
import {
    AuditLog,
    Claim,
    Feedback,
    Item,
    ItemReturn,
    Notification,
    User,
    type IItem,
} from '../models';
import { ROLES, VERIFICATION_STATUSES } from '../config/constants';
import {
    AppError,
    asyncHandler,
    buildMeta,
    escapeRegex,
    parseOptionalDate,
    parsePagination,
    toBool,
} from '../utils';
import { ITEM_POPULATE, serializeItem, type ItemLike } from '../utils/serializers';
import type { AuthRequest } from '../middleware';
import { getSettings, logAudit, notifyUsers } from '../services';
import {
    countRetentionCandidates,
    runRetentionSweep,
} from '../services/retention.service';
import { env } from '../config/env';
import { toCsv } from '../utils/csv';
import PDFDocument from 'pdfkit';

interface MonthlyBucket {
    label: string;
    month: string;
    lost: number;
    found: number;
    returned: number;
    total: number;
}

async function monthlyTrend(months: number, filter: FilterQuery<IItem> = {}): Promise<MonthlyBucket[]> {
    const start = new Date();
    start.setDate(1);
    start.setHours(0, 0, 0, 0);
    start.setMonth(start.getMonth() - (months - 1));

    const rows = await Item.aggregate<{
        _id: { year: number; month: number; type: string };
        count: number;
    }>([
        { $match: { ...filter, createdAt: { $gte: start } } },
        {
            $group: {
                _id: {
                    year: { $year: '$createdAt' },
                    month: { $month: '$createdAt' },
                    type: '$itemType',
                },
                count: { $sum: 1 },
            },
        },
    ]);

    const returnRows = await ItemReturn.aggregate<{
        _id: { year: number; month: number };
        count: number;
    }>([
        { $match: { status: 'completed', completedAt: { $gte: start } } },
        {
            $group: {
                _id: { year: { $year: '$completedAt' }, month: { $month: '$completedAt' } },
                count: { $sum: 1 },
            },
        },
    ]);

    const buckets: MonthlyBucket[] = [];
    for (let index = 0; index < months; index += 1) {
        const date = new Date(start);
        date.setMonth(start.getMonth() + index);
        const year = date.getFullYear();
        const month = date.getMonth() + 1;
        const pick = (type: string) =>
            rows.find(
                (row) => row._id.year === year && row._id.month === month && row._id.type === type
            )?.count ?? 0;
        const pickReturned =
            returnRows.find((row) => row._id.year === year && row._id.month === month)?.count ?? 0;

        const lost = pick('LOST');
        const found = pick('FOUND');
        buckets.push({
            label: date.toLocaleString('en-US', { month: 'short', year: '2-digit' }),
            month: `${year}-${String(month).padStart(2, '0')}`,
            lost,
            found,
            returned: pickReturned,
            total: lost + found,
        });
    }

    return buckets;
}

async function categoryBreakdown(limit = 8) {
    return Item.aggregate<{ _id: unknown; name?: string; lost: number; found: number; total: number }>([
        { $group: { _id: { category: '$category', type: '$itemType' }, count: { $sum: 1 } } },
        {
            $lookup: {
                from: 'categories',
                localField: '_id.category',
                foreignField: '_id',
                as: 'category',
            },
        },
        { $unwind: { path: '$category', preserveNullAndEmptyArrays: true } },
        {
            $group: {
                _id: '$_id.category',
                name: { $first: '$category.name' },
                lost: { $sum: { $cond: [{ $eq: ['$_id.type', 'LOST'] }, '$count', 0] } },
                found: { $sum: { $cond: [{ $eq: ['$_id.type', 'FOUND'] }, '$count', 0] } },
                total: { $sum: '$count' },
            },
        },
        { $sort: { total: -1 } },
        { $limit: limit },
    ]);
}

async function locationBreakdown(limit = 8) {
    return Item.aggregate<{ _id: unknown; name?: string; lost: number; found: number; total: number }>([
        { $group: { _id: { location: '$location', type: '$itemType' }, count: { $sum: 1 } } },
        {
            $lookup: {
                from: 'locations',
                localField: '_id.location',
                foreignField: '_id',
                as: 'location',
            },
        },
        { $unwind: { path: '$location', preserveNullAndEmptyArrays: true } },
        {
            $group: {
                _id: '$_id.location',
                name: { $first: '$location.name' },
                lost: { $sum: { $cond: [{ $eq: ['$_id.type', 'LOST'] }, '$count', 0] } },
                found: { $sum: { $cond: [{ $eq: ['$_id.type', 'FOUND'] }, '$count', 0] } },
                total: { $sum: '$count' },
            },
        },
        { $sort: { total: -1 } },
        { $limit: limit },
    ]);
}

async function claimStatusCounts() {
    const rows = await Claim.aggregate<{ _id: string; count: number }>([
        { $group: { _id: '$status', count: { $sum: 1 } } },
    ]);
    const get = (status: string) => rows.find((row) => row._id === status)?.count ?? 0;
    return {
        pending: get('pending'),
        underReview: get('under_review'),
        approved: get('approved'),
        rejected: get('rejected'),
        completed: get('completed'),
        total: rows.reduce((sum, row) => sum + row.count, 0),
    };
}

function percentage(part: number, whole: number): number {
    if (whole === 0) return 0;
    return Math.round((part / whole) * 1000) / 10;
}

function round1(value: number): number {
    return Math.round(value * 10) / 10;
}

async function averageDurationHours(
    model: Model<any>,
    match: Record<string, unknown>,
    startField: string,
    endField: string
): Promise<number> {
    const rows = await model.aggregate<{ _id: null; avgMs: number }>([
        { $match: match },
        {
            $project: {
                ms: { $subtract: [`$${endField}`, `$${startField}`] },
            },
        },
        { $match: { ms: { $gt: 0 } } },
        { $group: { _id: null, avgMs: { $avg: '$ms' } } },
    ]);
    const avgMs = rows[0]?.avgMs ?? 0;
    return avgMs > 0 ? round1(avgMs / 3600000) : 0;
}

async function recentItems(type: 'LOST' | 'FOUND', limit: number, filter: FilterQuery<IItem> = {}) {
    const items = await Item.find({ ...filter, itemType: type })
        .populate(ITEM_POPULATE)
        .sort({ createdAt: -1 })
        .limit(limit)
        .lean();
    return items.map((item) => serializeItem(item as unknown as ItemLike));
}

async function buildAdminDashboard() {
    const [
        lostItems,
        foundItems,
        returnedItems,
        pendingClaims,
        activeReports,
        totalUsers,
        securityOfficers,
        suspiciousReports,
        claimStats,
        monthlyStats,
        categoryStats,
        recentLost,
        recentFound,
        recentActivities,
        recentClaims,
    ] = await Promise.all([
        Item.countDocuments({ itemType: 'LOST' }),
        Item.countDocuments({ itemType: 'FOUND' }),
        Item.countDocuments({ itemStatus: 'returned' }),
        Claim.countDocuments({ status: { $in: ['pending', 'under_review'] } }),
        Item.countDocuments({ itemStatus: { $in: ['open', 'matched', 'claim_pending', 'approved'] } }),
        User.countDocuments(),
        User.countDocuments({ role: 'security', isActive: true }),
        Item.countDocuments({ isSuspicious: true }),
        claimStatusCounts(),
        monthlyTrend(6),
        categoryBreakdown(6),
        recentItems('LOST', 5),
        recentItems('FOUND', 5),
        AuditLog.find().sort({ createdAt: -1 }).limit(8).lean(),
        Claim.find()
            .populate('item', 'reportRef itemName itemStatus')
            .populate('claimant', 'fullName')
            .sort({ createdAt: -1 })
            .limit(5)
            .lean(),
    ]);

    return {
        role: 'admin',
        stats: {
            lostItems,
            foundItems,
            returnedItems,
            pendingClaims,
            activeReports,
            totalUsers,
            securityOfficers,
            suspiciousReports,
            returnRate: percentage(returnedItems, foundItems),
            recoveryRate: percentage(returnedItems, lostItems),
        },
        claimStats,
        monthlyStats,
        categoryStats,
        recentLost,
        recentFound,
        recentClaims,
        recentActivities,
    };
}

export const getRoleDashboard = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const user = req.user!;

    if (user.role === 'admin') {
        res.json({ success: true, data: await buildAdminDashboard() });
        return;
    }

    if (user.role === 'security') {
        const [
            assignedItems,
            pendingClaims,
            scheduledReturns,
            readyForCollection,
            completedReturns,
            recentAssigned,
            claimsToReview,
            recentReturns,
        ] = await Promise.all([
            Item.countDocuments({ assignedTo: user.id }),
            Claim.countDocuments({ status: { $in: ['pending', 'under_review'] } }),
            ItemReturn.countDocuments({ handledBy: user.id, status: 'scheduled' }),
            ItemReturn.countDocuments({ handledBy: user.id, status: 'ready_for_collection' }),
            ItemReturn.countDocuments({ handledBy: user.id, status: 'completed' }),
            Item.find({ assignedTo: user.id })
                .populate(ITEM_POPULATE)
                .sort({ updatedAt: -1 })
                .limit(5)
                .lean(),
            Claim.find({ status: { $in: ['pending', 'under_review'] } })
                .populate('item', 'reportRef itemName itemStatus images')
                .populate('claimant', 'fullName')
                .sort({ createdAt: -1 })
                .limit(5)
                .lean(),
            ItemReturn.find({ handledBy: user.id })
                .populate('item', 'reportRef itemName')
                .populate('returnedTo', 'fullName')
                .sort({ createdAt: -1 })
                .limit(5)
                .lean(),
        ]);

        res.json({
            success: true,
            data: {
                role: 'security',
                stats: {
                    assignedItems,
                    pendingClaims,
                    scheduledReturns,
                    readyForCollection,
                    completedReturns,
                },
                recentAssigned: recentAssigned.map((item) =>
                    serializeItem(item as unknown as ItemLike, user)
                ),
                claimsToReview,
                recentReturns,
            },
        });
        return;
    }

    const [
        myLost,
        myFound,
        myReturned,
        myPendingClaims,
        myMatches,
        recentReports,
        recentNotifications,
        monthlyStats,
    ] = await Promise.all([
        Item.countDocuments({ reportedBy: user.id, itemType: 'LOST' }),
        Item.countDocuments({ reportedBy: user.id, itemType: 'FOUND' }),
        Item.countDocuments({ reportedBy: user.id, itemStatus: 'returned' }),
        Claim.countDocuments({ claimant: user.id, status: { $in: ['pending', 'under_review'] } }),
        Item.countDocuments({ reportedBy: user.id, itemStatus: 'matched' }),
        Item.find({ reportedBy: user.id })
            .select('+privateDetails')
            .populate(ITEM_POPULATE)
            .sort({ createdAt: -1 })
            .limit(5)
            .lean(),
        Notification.find({ user: user.id }).sort({ createdAt: -1 }).limit(5).lean(),
        monthlyTrend(6, { reportedBy: user.id }),
    ]);

    res.json({
        success: true,
        data: {
            role: 'user',
            stats: {
                myLost,
                myFound,
                myReturned,
                myPendingClaims,
                possibleMatches: myMatches,
            },
            recentReports: recentReports.map((item) =>
                serializeItem(item as unknown as ItemLike, user)
            ),
            recentNotifications,
            monthlyStats,
        },
    });
});

export const getAdminDashboard = asyncHandler<AuthRequest>(async (_req, res: Response) => {
    res.json({ success: true, data: await buildAdminDashboard() });
});

export const getAnalytics = asyncHandler<AuthRequest>(async (_req, res: Response) => {
    const [
        lostItems,
        foundItems,
        returnedItems,
        unresolvedItems,
        totalUsers,
        claimStats,
        topLostCategories,
        monthlyTrends,
        topLocations,
        custodyBreakdown,
        avgClaimReviewHours,
        avgReturnHours,
        feedbackRows,
        respondedFeedback,
        verifiedUsers,
        pendingVerifications,
    ] = await Promise.all([
        Item.countDocuments({ itemType: 'LOST' }),
        Item.countDocuments({ itemType: 'FOUND' }),
        Item.countDocuments({ itemStatus: 'returned' }),
        Item.countDocuments({ itemStatus: { $in: ['open', 'matched', 'claim_pending', 'approved'] } }),
        User.countDocuments(),
        claimStatusCounts(),
        Item.aggregate<{ _id: unknown; name?: string; count: number }>([
            { $match: { itemType: 'LOST' } },
            { $group: { _id: '$category', count: { $sum: 1 } } },
            {
                $lookup: {
                    from: 'categories',
                    localField: '_id',
                    foreignField: '_id',
                    as: 'category',
                },
            },
            { $unwind: { path: '$category', preserveNullAndEmptyArrays: true } },
            { $project: { _id: 1, name: '$category.name', count: 1 } },
            { $sort: { count: -1 } },
            { $limit: 8 },
        ]),
        monthlyTrend(12),
        locationBreakdown(8),
        Item.aggregate<{ _id: string; count: number }>([
            { $match: { itemType: 'FOUND' } },
            { $group: { _id: '$custodyStatus', count: { $sum: 1 } } },
        ]),
        averageDurationHours(Claim, { reviewedAt: { $exists: true, $ne: null } }, 'submittedAt', 'reviewedAt'),
        averageDurationHours(ItemReturn, { status: 'completed' }, 'createdAt', 'completedAt'),
        Feedback.aggregate<{ _id: null; avg: number; count: number }>([
            { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } },
        ]),
        Feedback.countDocuments({ status: { $ne: 'new' } }),
        User.countDocuments({ verificationStatus: 'verified' }),
        User.countDocuments({ verificationStatus: 'pending' }),
    ]);

    const feedback = feedbackRows[0];

    res.json({
        success: true,
        data: {
            totals: {
                lostItems,
                foundItems,
                returnedItems,
                unresolvedItems,
                totalUsers,
            },
            claims: claimStats,
            returnSuccessRate: percentage(returnedItems, foundItems),
            recoveryRate: percentage(returnedItems, lostItems),
            processingTimes: {
                avgClaimReviewHours,
                avgClaimReviewDays: round1(avgClaimReviewHours / 24),
                avgReturnHours,
                avgReturnDays: round1(avgReturnHours / 24),
            },
            feedback: {
                averageRating: feedback ? round1(feedback.avg) : 0,
                total: feedback?.count ?? 0,
                responded: respondedFeedback,
            },
            verification: {
                verified: verifiedUsers,
                pending: pendingVerifications,
            },
            topLostCategories,
            monthlyTrends,
            topLocations,
            custodyBreakdown,
        },
    });
});

export const listUsers = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const { role, search } = req.query as Record<string, string | undefined>;

    const filter: FilterQuery<typeof User> = {};
    if (role && (ROLES as readonly string[]).includes(role)) filter.role = role;
    if (search?.trim()) {
        const regex = new RegExp(escapeRegex(search.trim()), 'i');
        filter.$or = [{ fullName: regex }, { email: regex }, { phone: regex }, { organizationId: regex }];
    }

    const { page, limit, skip } = parsePagination(req.query, 15);
    const [users, total] = await Promise.all([
        User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
        User.countDocuments(filter),
    ]);

    res.json({
        success: true,
        data: users.map((user) => ({ ...user.toPublicJSON(), lastLoginAt: user.lastLoginAt })),
        meta: buildMeta(total, page, limit),
    });
});

export const createStaff = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const { fullName, email, phone, organizationId, role, password } = req.body;
    const normalizedEmail = String(email).toLowerCase();

    if (await User.exists({ email: normalizedEmail })) {
        throw new AppError(409, 'An account with this email already exists');
    }

    const user = await User.create({
        fullName,
        email: normalizedEmail,
        phone,
        organizationId: organizationId || undefined,
        role,
        passwordHash: await bcrypt.hash(String(password), 10),
    });

    await logAudit({
        actor: req.user,
        action: 'user.created',
        targetType: 'User',
        targetId: user.id,
        metadata: { email: normalizedEmail, role },
        req,
    });

    res.status(201).json({
        success: true,
        message: `${role === 'admin' ? 'Administrator' : 'Security officer'} account created`,
        data: user.toPublicJSON(),
    });
});

export const updateUser = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const user = await User.findById(req.params.id);
    if (!user) throw new AppError(404, 'User not found');

    const { role, isActive, fullName, phone } = req.body;
    const isSelf = String(user._id) === req.user?.id;

    if (isSelf && role && role !== user.role) {
        throw new AppError(400, 'You cannot change your own role');
    }
    if (isSelf && isActive !== undefined && !toBool(isActive)) {
        throw new AppError(400, 'You cannot deactivate your own account');
    }

    if (role !== undefined) user.role = role;
    if (isActive !== undefined) user.isActive = toBool(isActive);
    if (fullName !== undefined) user.fullName = fullName;
    if (phone !== undefined) user.phone = phone;

    await user.save();

    await logAudit({
        actor: req.user,
        action: 'user.updated',
        targetType: 'User',
        targetId: user.id,
        metadata: { role: user.role, isActive: user.isActive },
        req,
    });

    res.json({
        success: true,
        message: 'User updated',
        data: { ...user.toPublicJSON(), lastLoginAt: user.lastLoginAt },
    });
});

export const listVerifications = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const { status } = req.query as Record<string, string | undefined>;

    const filter: FilterQuery<typeof User> = {};
    if (status && (VERIFICATION_STATUSES as readonly string[]).includes(status)) {
        filter.verificationStatus = status;
    } else {
        filter.verificationStatus = { $ne: 'unverified' };
        filter.universityId = { $exists: true };
    }

    const { page, limit, skip } = parsePagination(req.query, 15);
    const [users, total] = await Promise.all([
        User.find(filter).sort({ updatedAt: -1 }).skip(skip).limit(limit),
        User.countDocuments(filter),
    ]);

    res.json({
        success: true,
        data: users.map((user) => user.toPublicJSON()),
        meta: buildMeta(total, page, limit),
    });
});

export const reviewVerification = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const user = await User.findById(req.params.id);
    if (!user) throw new AppError(404, 'User not found');
    if (!user.universityId) {
        throw new AppError(400, 'This user has not submitted a university ID');
    }

    const { decision, note } = req.body;
    user.verificationStatus = decision;
    user.verificationNote = note || undefined;
    user.verifiedBy = new Types.ObjectId(req.user!.id);
    user.verifiedAt = decision === 'verified' ? new Date() : undefined;
    await user.save();

    await notifyUsers([user._id], {
        type: 'system',
        title:
            decision === 'verified'
                ? 'University ID verified'
                : 'University ID verification rejected',
        message:
            decision === 'verified'
                ? 'Your university ID has been verified. You can now use all student services.'
                : `Your university ID verification was rejected.${note ? ` Reason: ${note}` : ''}`,
        link: '/profile',
    });

    await logAudit({
        actor: req.user,
        action: `user.verification_${decision}`,
        targetType: 'User',
        targetId: user.id,
        metadata: { universityId: user.universityId, note: note || undefined },
        req,
    });

    res.json({
        success: true,
        message: `University ID ${decision}`,
        data: user.toPublicJSON(),
    });
});

export const listAuditLogs = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const { action, actorRole, dateFrom, dateTo } = req.query as Record<string, string | undefined>;

    const filter: FilterQuery<typeof AuditLog> = {};
    if (action?.trim()) filter.action = new RegExp(escapeRegex(action.trim()), 'i');
    if (actorRole && (ROLES as readonly string[]).includes(actorRole)) filter.actorRole = actorRole;

    const from = parseOptionalDate(dateFrom);
    const to = parseOptionalDate(dateTo);
    if (from || to) {
        filter.createdAt = {
            ...(from ? { $gte: from } : {}),
            ...(to ? { $lte: new Date(to.setHours(23, 59, 59, 999)) } : {}),
        };
    }

    const { page, limit, skip } = parsePagination(req.query, 20);
    const [logs, total] = await Promise.all([
        AuditLog.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
        AuditLog.countDocuments(filter),
    ]);

    res.json({
        success: true,
        data: logs.map((log) => ({ ...log, id: String(log._id) })),
        meta: buildMeta(total, page, limit),
    });
});

export const getSystemSettings = asyncHandler<AuthRequest>(async (_req, res: Response) => {
    const settings = await getSettings();
    res.json({ success: true, data: settings });
});

export const getPublicSettings = asyncHandler(async (_req, res: Response) => {
    const settings = await getSettings();
    res.json({
        success: true,
        data: {
            organizationName: settings.organizationName,
            allowRegistration: settings.allowRegistration,
            maintenanceNotice: settings.maintenanceNotice,
            contactEmail: settings.contactEmail,
        },
    });
});

export const updateSystemSettings = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const settings = await getSettings();
    const body = req.body;

    if (body.organizationName !== undefined) settings.organizationName = body.organizationName;
    if (body.allowRegistration !== undefined) settings.allowRegistration = toBool(body.allowRegistration);
    if (body.matchThreshold !== undefined) settings.matchThreshold = Number(body.matchThreshold);
    if (body.imageMatchWeight !== undefined) settings.imageMatchWeight = Number(body.imageMatchWeight);
    if (body.maxImagesPerItem !== undefined) settings.maxImagesPerItem = Number(body.maxImagesPerItem);
    if (body.claimAutoCloseDays !== undefined) settings.claimAutoCloseDays = Number(body.claimAutoCloseDays);
    if (body.contactEmail !== undefined) settings.contactEmail = body.contactEmail;
    if (body.maintenanceNotice !== undefined) settings.maintenanceNotice = body.maintenanceNotice;
    settings.updatedBy = req.user?.id as unknown as typeof settings.updatedBy;

    await settings.save();

    await logAudit({
        actor: req.user,
        action: 'settings.updated',
        targetType: 'SystemSetting',
        targetId: settings.id,
        req,
    });

    res.json({ success: true, message: 'Settings updated', data: settings });
});

export const listAllNotifications = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const { search } = req.query as Record<string, string | undefined>;

    const filter: FilterQuery<typeof Notification> = {};
    if (search?.trim()) {
        const regex = new RegExp(escapeRegex(search.trim()), 'i');
        filter.$or = [{ title: regex }, { message: regex }];
    }

    const { page, limit, skip } = parsePagination(req.query, 20);
    const [notifications, total] = await Promise.all([
        Notification.find(filter)
            .populate('user', 'fullName email role')
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .lean(),
        Notification.countDocuments(filter),
    ]);

    res.json({
        success: true,
        data: notifications.map((notification) => ({
            ...notification,
            id: String(notification._id),
        })),
        meta: buildMeta(total, page, limit),
    });
});

export const broadcastNotification = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const { title, message, role } = req.body;
    const targetRole = role && role !== 'all' ? role : undefined;

    const filter: FilterQuery<typeof User> = { isActive: true };
    if (targetRole) filter.role = targetRole;

    const recipients = await User.find(filter).select('_id');
    await notifyUsers(
        recipients.map((user) => user._id),
        { type: 'system', title, message, link: '/notifications' }
    );

    await logAudit({
        actor: req.user,
        action: 'notification.broadcast',
        targetType: 'Notification',
        metadata: { title, role: targetRole ?? 'all', recipients: recipients.length },
        req,
    });

    res.json({
        success: true,
        message: `Notification sent to ${recipients.length} user(s)`,
        data: { recipients: recipients.length },
    });
});

const EXPORT_LIMIT = 10000;

function exportStamp(): string {
    return new Date().toISOString().slice(0, 10);
}

export const exportItemsCsv = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const { type, status, dateFrom, dateTo } = req.query as Record<string, string | undefined>;
    const filter: FilterQuery<IItem> = { deletedAt: null };
    if (type === 'LOST' || type === 'FOUND') filter.itemType = type;
    if (status) filter.itemStatus = status;
    const from = parseOptionalDate(dateFrom);
    const to = parseOptionalDate(dateTo);
    if (from || to) {
        filter.createdAt = {
            ...(from ? { $gte: from } : {}),
            ...(to ? { $lte: new Date(to.setHours(23, 59, 59, 999)) } : {}),
        };
    }

    const items = await Item.find(filter)
        .populate('category', 'name')
        .populate('reportedBy', 'fullName email')
        .sort({ createdAt: -1 })
        .limit(EXPORT_LIMIT)
        .lean();

    const csv = toCsv(items, [
        { header: 'Report Ref', value: (item) => item.reportRef },
        { header: 'Type', value: (item) => item.itemType },
        { header: 'Name', value: (item) => item.itemName },
        { header: 'Category', value: (item) => (item.category as unknown as { name?: string })?.name },
        { header: 'Colour', value: (item) => item.color },
        { header: 'Brand', value: (item) => item.brand },
        { header: 'Location', value: (item) => item.locationName },
        { header: 'Event date', value: (item) => item.eventDate },
        { header: 'Status', value: (item) => item.itemStatus },
        { header: 'Custody', value: (item) => item.custodyStatus },
        { header: 'Suspicious', value: (item) => item.isSuspicious },
        { header: 'Archived at', value: (item) => item.archivedAt },
        { header: 'Reporter', value: (item) => (item.reportedBy as unknown as { fullName?: string })?.fullName },
        { header: 'Reporter email', value: (item) => (item.reportedBy as unknown as { email?: string })?.email },
        { header: 'Created at', value: (item) => item.createdAt },
    ]);

    await logAudit({
        actor: req.user,
        action: 'admin.export',
        targetType: 'Item',
        metadata: { dataset: 'items', count: items.length },
        req,
    });

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="items-${exportStamp()}.csv"`);
    res.send(csv);
});

export const exportClaimsCsv = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const claims = await Claim.find({})
        .populate('item', 'itemName reportRef itemType')
        .populate('claimant', 'fullName email')
        .sort({ createdAt: -1 })
        .limit(EXPORT_LIMIT)
        .lean();

    const csv = toCsv(claims, [
        { header: 'Claim Ref', value: (claim) => claim.claimRef },
        { header: 'Item', value: (claim) => (claim.item as unknown as { itemName?: string })?.itemName },
        { header: 'Item Ref', value: (claim) => (claim.item as unknown as { reportRef?: string })?.reportRef },
        { header: 'Claimant', value: (claim) => (claim.claimant as unknown as { fullName?: string })?.fullName },
        { header: 'Claimant email', value: (claim) => (claim.claimant as unknown as { email?: string })?.email },
        { header: 'Status', value: (claim) => claim.status },
        { header: 'Submitted at', value: (claim) => claim.submittedAt },
        { header: 'Reviewed at', value: (claim) => claim.reviewedAt },
        { header: 'Review reason', value: (claim) => claim.reviewReason },
    ]);

    await logAudit({
        actor: req.user,
        action: 'admin.export',
        targetType: 'Claim',
        metadata: { dataset: 'claims', count: claims.length },
        req,
    });

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="claims-${exportStamp()}.csv"`);
    res.send(csv);
});

export const exportAnalyticsPdf = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const [totalItems, openLost, openFound, claimPending, returned, totalClaims, approvedClaims, users] =
        await Promise.all([
            Item.countDocuments({ deletedAt: null }),
            Item.countDocuments({ itemType: 'LOST', itemStatus: { $in: ['open', 'matched'] }, deletedAt: null }),
            Item.countDocuments({ itemType: 'FOUND', itemStatus: { $in: ['open', 'matched', 'claim_pending'] }, deletedAt: null }),
            Item.countDocuments({ itemStatus: 'claim_pending', deletedAt: null }),
            Item.countDocuments({ itemStatus: 'returned', deletedAt: null }),
            Claim.countDocuments({}),
            Claim.countDocuments({ status: { $in: ['approved', 'completed'] } }),
            User.countDocuments({ isActive: true }),
        ]);

    await logAudit({
        actor: req.user,
        action: 'admin.export',
        targetType: 'Analytics',
        metadata: { dataset: 'analytics-pdf' },
        req,
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="analytics-${exportStamp()}.pdf"`);

    const doc = new PDFDocument({ margin: 50 });
    doc.pipe(res);
    doc.fontSize(18).text('Haramaya University - Lost & Found Analytics', { align: 'center' });
    doc.moveDown(0.4);
    doc.fontSize(10).fillColor('#555555').text(`Generated ${new Date().toUTCString()}`, { align: 'center' });
    doc.moveDown(1.5).fillColor('#000000');

    const rows: Array<[string, number]> = [
        ['Total active users', users],
        ['Total items', totalItems],
        ['Open lost reports', openLost],
        ['Available found items', openFound],
        ['Items awaiting claim review', claimPending],
        ['Items returned to owners', returned],
        ['Total claims', totalClaims],
        ['Approved or completed claims', approvedClaims],
    ];

    doc.fontSize(13).text('Summary', { underline: true }).moveDown(0.5);
    for (const [label, value] of rows) {
        doc.fontSize(11).text(`${label}: ${value}`).moveDown(0.2);
    }

    doc.moveDown(1).fontSize(9).fillColor('#777777').text(
        'This report was generated directly from live database counts by the Lost & Found administration console.'
    );
    doc.end();
});

export const getRetentionStatus = asyncHandler<AuthRequest>(async (_req, res: Response) => {
    res.json({
        success: true,
        data: {
            enabled: env.retentionEnabled,
            days: env.retentionDays,
            candidates: await countRetentionCandidates(),
        },
    });
});

export const runRetentionNow = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const result = await runRetentionSweep(false);
    await logAudit({
        actor: req.user,
        action: 'admin.retention_run',
        targetType: 'Item',
        metadata: { archived: result.archived },
        req,
    });
    res.json({
        success: true,
        message: result.archived
            ? `${result.archived} unclaimed item(s) archived`
            : 'No unclaimed items matched the retention policy',
        data: result,
    });
});
