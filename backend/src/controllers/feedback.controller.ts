import type { Types } from 'mongoose';
import type { FilterQuery } from 'mongoose';
import type { Response } from 'express';
import { Feedback, ItemReturn } from '../models';
import { AppError, asyncHandler, buildMeta, parsePagination } from '../utils';
import type { AuthRequest } from '../middleware';
import { logAudit, notifyUsers } from '../services';

interface FeedbackUserRef {
    _id: Types.ObjectId;
    fullName: string;
    email: string;
    role: string;
}

function serializeFeedback(entry: {
    id: string;
    rating: number;
    category: string;
    message: string;
    status: string;
    response?: string;
    createdAt: Date;
    updatedAt: Date;
    user: FeedbackUserRef;
}) {
    return {
        id: entry.id,
        rating: entry.rating,
        category: entry.category,
        message: entry.message,
        status: entry.status,
        response: entry.response,
        createdAt: entry.createdAt,
        updatedAt: entry.updatedAt,
        user: entry.user
            ? {
                  id: String(entry.user._id),
                  fullName: entry.user.fullName,
                  email: entry.user.email,
                  role: entry.user.role,
              }
            : null,
    };
}

export const createFeedback = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const { rating, category, message, return: returnId } = req.body;
    const user = req.user!;

    let itemReturnId: string | null = null;
    if (returnId) {
        const record = await ItemReturn.findById(returnId);
        if (!record) throw new AppError(404, 'Return record not found');
        if (String(record.returnedTo) !== user.id) {
            throw new AppError(403, 'You can only rate your own completed returns');
        }
        if (record.status !== 'completed') {
            throw new AppError(400, 'This return is not completed yet');
        }
        if (record.feedbackReference) {
            throw new AppError(409, 'You have already rated this return');
        }
        if (await Feedback.exists({ return: record._id })) {
            throw new AppError(409, 'You have already rated this return');
        }
        itemReturnId = String(record._id);
    }

    const feedback = await Feedback.create({
        user: user.id,
        return: itemReturnId ?? undefined,
        rating,
        category: category || 'service',
        message,
    });

    if (itemReturnId) {
        await ItemReturn.findByIdAndUpdate(itemReturnId, { feedbackReference: feedback._id });
    }

    await logAudit({
        actor: req.user,
        action: 'feedback.submitted',
        targetType: 'Feedback',
        targetId: feedback.id,
        metadata: { rating, category: feedback.category },
        req,
    });

    res.status(201).json({
        success: true,
        message: 'Thank you for your feedback',
        data: { id: feedback.id, rating: feedback.rating, status: feedback.status },
    });
});

export const listMyFeedback = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const entries = await Feedback.find({ user: req.user!.id }).sort({ createdAt: -1 }).limit(20);

    res.json({
        success: true,
        data: entries.map((entry) => ({
            id: entry.id,
            rating: entry.rating,
            category: entry.category,
            message: entry.message,
            status: entry.status,
            response: entry.response,
            createdAt: entry.createdAt,
        })),
    });
});

export const listFeedback = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const { status } = req.query as Record<string, string | undefined>;

    const filter: FilterQuery<typeof Feedback> = {};
    if (status) filter.status = status;

    const { page, limit, skip } = parsePagination(req.query, 15);
    const [entries, total] = await Promise.all([
        Feedback.find(filter)
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .populate<{ user: FeedbackUserRef }>('user', 'fullName email role'),
        Feedback.countDocuments(filter),
    ]);

    res.json({
        success: true,
        data: entries.map((entry) =>
            serializeFeedback({
                id: entry.id,
                rating: entry.rating,
                category: entry.category,
                message: entry.message,
                status: entry.status,
                response: entry.response,
                createdAt: entry.createdAt,
                updatedAt: entry.updatedAt,
                user: entry.user,
            })
        ),
        meta: buildMeta(total, page, limit),
    });
});

export const respondFeedback = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const feedback = await Feedback.findById(req.params.id);
    if (!feedback) throw new AppError(404, 'Feedback not found');

    const { status, response } = req.body;
    if (status !== undefined) feedback.status = status;
    if (response !== undefined) {
        feedback.response = response || undefined;
        feedback.respondedBy = req.user!.id as unknown as Types.ObjectId;
        feedback.respondedAt = new Date();
        if (status === undefined && feedback.status === 'new') feedback.status = 'reviewed';
    }

    await feedback.save();

    await notifyUsers([feedback.user], {
        type: 'system',
        title: 'Feedback received a response',
        message: feedback.response
            ? `The lost and found team replied to your feedback: ${feedback.response}`
            : 'Your feedback was marked as reviewed.',
        link: '/feedback',
    });

    await logAudit({
        actor: req.user,
        action: 'feedback.responded',
        targetType: 'Feedback',
        targetId: feedback.id,
        metadata: { status: feedback.status },
        req,
    });

    res.json({ success: true, message: 'Feedback updated', data: { id: feedback.id, status: feedback.status } });
});
