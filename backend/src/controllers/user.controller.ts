import bcrypt from 'bcryptjs';
import type { Response } from 'express';
import { User } from '../models';
import { AppError, asyncHandler } from '../utils';
import type { AuthRequest } from '../middleware/auth';
import { notifyStaff } from '../services';
import { persistUpload, removeByUrl } from '../services/storage.service';

export const getProfile = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const user = await User.findById(req.user?.id);
    if (!user) throw new AppError(404, 'User not found');

    res.json({ success: true, data: { user: user.toPublicJSON() } });
});

export const updateProfile = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const user = await User.findById(req.user?.id);
    if (!user) throw new AppError(404, 'User not found');

    const { fullName, phone, organizationId, notificationPreferences, language } = req.body;
    if (fullName !== undefined) user.fullName = fullName;
    if (phone !== undefined) user.phone = phone;
    if (organizationId !== undefined) user.organizationId = organizationId || undefined;
    if (language === 'en' || language === 'am' || language === 'om') user.language = language;
    if (notificationPreferences && typeof notificationPreferences === 'object') {
        const current =
            user.notificationPreferences ?? { inApp: true, email: false, sms: false, push: false };
        const keep = (key: 'inApp' | 'email' | 'sms' | 'push') =>
            notificationPreferences[key] === undefined
                ? current[key]
                : Boolean(notificationPreferences[key]);
        user.notificationPreferences = {
            inApp: keep('inApp'),
            email: keep('email'),
            sms: keep('sms'),
            push: keep('push'),
        };
    }

    await user.save();

    res.json({
        success: true,
        message: 'Profile updated',
        data: { user: user.toPublicJSON() },
    });
});

export const updateAvatar = asyncHandler<AuthRequest>(async (req, res: Response) => {
    if (!req.file) throw new AppError(400, 'Choose an image to upload');

    const user = await User.findById(req.user?.id);
    if (!user) throw new AppError(404, 'User not found');

    if (user.avatarUrl) await removeByUrl(user.avatarUrl);

    const stored = await persistUpload('avatars', req.file);
    user.avatarUrl = stored.url;
    await user.save({ validateBeforeSave: false });

    res.json({
        success: true,
        message: 'Profile picture updated',
        data: { user: user.toPublicJSON() },
    });
});

export const listOfficers = asyncHandler<AuthRequest>(async (_req, res: Response) => {
    const officers = await User.find({ role: 'security', isActive: true })
        .sort({ fullName: 1 })
        .limit(100);

    res.json({ success: true, data: officers.map((officer) => officer.toPublicJSON()) });
});

export const submitUniversityId = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const user = await User.findById(req.user?.id);
    if (!user) throw new AppError(404, 'User not found');

    const universityId = String(req.body.universityId).trim().toUpperCase();
    const existing = await User.findOne({ universityId, _id: { $ne: user._id } }).select('_id');
    if (existing) {
        throw new AppError(409, 'This university ID is already registered to another account');
    }

    user.universityId = universityId;
    user.verificationStatus = 'pending';
    user.verificationNote = undefined;
    user.verifiedAt = undefined;
    user.verifiedBy = undefined;
    await user.save();

    await notifyStaff({
        type: 'system',
        title: 'University ID verification pending',
        message: `${user.fullName} submitted university ID ${universityId} for verification.`,
        link: '/admin/verifications',
    });

    res.json({
        success: true,
        message: 'University ID submitted for verification',
        data: { user: user.toPublicJSON() },
    });
});

export const changePassword = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const user = await User.findById(req.user?.id).select('+passwordHash');
    if (!user) throw new AppError(404, 'User not found');

    const { currentPassword, newPassword } = req.body;
    if (!(await user.comparePassword(String(currentPassword)))) {
        throw new AppError(401, 'Current password is incorrect');
    }

    user.passwordHash = await bcrypt.hash(String(newPassword), 10);
    await user.save({ validateBeforeSave: false });

    res.json({ success: true, message: 'Password updated' });
});
