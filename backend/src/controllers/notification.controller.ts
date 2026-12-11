import type { FilterQuery } from 'mongoose';
import type { Response } from 'express';
import { Notification, PushSubscription, type INotification } from '../models';
import { getVapidPublicKey } from '../services/push.service';
import { AppError, asyncHandler, buildMeta, parsePagination, toBool } from '../utils';
import type { AuthRequest } from '../middleware/auth';

export const listNotifications = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const { page, limit, skip } = parsePagination(req.query, 15);

    const filter: FilterQuery<INotification> = { user: req.user?.id };
    if (toBool(req.query.unreadOnly)) filter.isRead = false;

    const [notifications, total, unreadCount] = await Promise.all([
        Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
        Notification.countDocuments(filter),
        Notification.countDocuments({ user: req.user?.id, isRead: false }),
    ]);

    res.json({
        success: true,
        data: notifications,
        meta: { ...buildMeta(total, page, limit), unreadCount },
    });
});

export const getUnreadCount = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const count = await Notification.countDocuments({ user: req.user?.id, isRead: false });
    res.json({ success: true, data: { count } });
});

export const markNotificationRead = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const notification = await Notification.findOneAndUpdate(
        { _id: req.params.id, user: req.user?.id },
        { isRead: true, readAt: new Date() },
        { new: true }
    );

    if (!notification) throw new AppError(404, 'Notification not found');

    res.json({ success: true, message: 'Notification marked as read', data: notification });
});

export const markAllNotificationsRead = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const result = await Notification.updateMany(
        { user: req.user?.id, isRead: false },
        { isRead: true, readAt: new Date() }
    );

    res.json({
        success: true,
        message: 'All notifications marked as read',
        data: { updated: result.modifiedCount },
    });
});

export const getPushPublicKeyHandler = asyncHandler<AuthRequest>(async (_req, res: Response) => {
    const publicKey = getVapidPublicKey();
    res.json({ success: true, data: { available: Boolean(publicKey), publicKey } });
});

export const subscribePush = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const subscription = req.body?.subscription ?? req.body;
    const endpoint = subscription?.endpoint;
    const p256dh = subscription?.keys?.p256dh;
    const auth = subscription?.keys?.auth;

    if (!endpoint || !p256dh || !auth) {
        throw new AppError(400, 'A valid push subscription (endpoint and keys) is required');
    }

    await PushSubscription.findOneAndUpdate(
        { endpoint },
        {
            user: req.user!.id,
            endpoint,
            p256dh,
            auth,
            userAgent: req.get('user-agent')?.slice(0, 300),
        },
        { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    res.status(201).json({ success: true, message: 'Push notifications enabled for this device' });
});

export const unsubscribePush = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const endpoint = req.body?.endpoint ?? req.body?.subscription?.endpoint;
    if (endpoint) {
        await PushSubscription.deleteOne({ user: req.user!.id, endpoint });
    } else {
        await PushSubscription.deleteMany({ user: req.user!.id });
    }
    res.json({ success: true, message: 'Push notifications disabled for this device' });
});
