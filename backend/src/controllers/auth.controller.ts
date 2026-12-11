import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import type { Response } from 'express';
import { env } from '../config/env';
import { User } from '../models';
import { AppError, asyncHandler, clearTokenCookie, setTokenCookie, signToken } from '../utils';
import type { AuthRequest } from '../middleware/auth';
import { createNotification, getSettings, logAudit } from '../services';
import { sendMail } from '../services/mailer.service';
import { logger } from '../utils/logger';

export const register = asyncHandler(async (req, res: Response) => {
    const settings = await getSettings();
    if (!settings.allowRegistration) {
        throw new AppError(403, 'Registration is currently disabled by the administrator');
    }

    const { fullName, email, phone, organizationId, password } = req.body;
    const normalizedEmail = String(email).toLowerCase();

    if (await User.exists({ email: normalizedEmail })) {
        throw new AppError(409, 'An account with this email already exists');
    }

    const user = await User.create({
        fullName,
        email: normalizedEmail,
        phone,
        organizationId: organizationId || undefined,
        passwordHash: await bcrypt.hash(password, 10),
        role: 'user',
    });

    const token = signToken(user.id);
    setTokenCookie(res, token);

    await logAudit({
        actor: { id: user.id, role: user.role, email: user.email, fullName: user.fullName },
        action: 'auth.registered',
        targetType: 'User',
        targetId: user.id,
        metadata: { email: normalizedEmail },
        req,
    });

    await createNotification({
        user: user._id,
        type: 'system',
        title: 'Welcome to Lost & Found',
        message:
            'Your account is ready. Report a lost item or browse found items to get started.',
        link: '/dashboard',
    });

    res.status(201).json({
        success: true,
        message: 'Registration successful',
        data: { user: user.toPublicJSON(), token },
    });
});

export const login = asyncHandler(async (req, res: Response) => {
    const { email, password } = req.body;
    const user = await User.findOne({ email: String(email).toLowerCase() }).select('+passwordHash');

    if (!user || !(await user.comparePassword(String(password)))) {
        throw new AppError(401, 'Invalid email or password');
    }
    if (!user.isActive) {
        throw new AppError(403, 'Your account has been deactivated. Contact an administrator.');
    }

    user.lastLoginAt = new Date();
    await user.save({ validateBeforeSave: false });

    await logAudit({
        actor: { id: user.id, role: user.role, email: user.email, fullName: user.fullName },
        action: 'auth.login',
        targetType: 'User',
        targetId: user.id,
        req,
    });

    const token = signToken(user.id);
    setTokenCookie(res, token);

    res.json({
        success: true,
        message: 'Signed in successfully',
        data: { user: user.toPublicJSON(), token },
    });
});

export const logout = asyncHandler(async (_req, res: Response) => {
    clearTokenCookie(res);
    res.json({ success: true, message: 'Signed out' });
});

export const getMe = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const user = await User.findById(req.user?.id);
    if (!user) throw new AppError(404, 'User not found');

    res.json({ success: true, data: { user: user.toPublicJSON() } });
});

export const forgotPassword = asyncHandler(async (req, res: Response) => {
    const email = String(req.body.email).toLowerCase();
    const user = await User.findOne({ email }).select('+resetPasswordToken +resetPasswordExpires');

    const genericMessage =
        'If an account exists for that email, password reset instructions have been sent.';

    if (!user) {
        res.json({ success: true, message: genericMessage });
        return;
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    user.resetPasswordToken = crypto.createHash('sha256').update(rawToken).digest('hex');
    user.resetPasswordExpires = new Date(Date.now() + env.resetTokenExpiresMinutes * 60 * 1000);
    await user.save({ validateBeforeSave: false });

    const baseUrl = env.corsOrigin.split(',')[0].trim();
    const resetUrl = `${baseUrl}/reset-password?token=${rawToken}`;

    const emailed = await sendMail({
        to: user.email,
        subject: 'Reset your Lost & Found password',
        text: `Use this link within ${env.resetTokenExpiresMinutes} minutes to reset your password: ${resetUrl}\n\nIf you did not request this, you can ignore this email.`,
        html: `<p>Use the link below within ${env.resetTokenExpiresMinutes} minutes to reset your password.</p><p><a href="${resetUrl}">Reset password</a></p><p>If you did not request this, you can ignore this email.</p>`,
    });
    if (!emailed) {
        logger.info({ email, resetUrl }, 'Password reset link generated (email not delivered)');
    }

    res.json({
        success: true,
        message: genericMessage,
        ...(env.nodeEnv === 'production' ? {} : { data: { resetUrl } }),
    });
});

export const resetPassword = asyncHandler(async (req, res: Response) => {
    const { token, password } = req.body;
    const hashedToken = crypto.createHash('sha256').update(String(token)).digest('hex');

    const user = await User.findOne({
        resetPasswordToken: hashedToken,
        resetPasswordExpires: { $gt: new Date() },
    }).select('+passwordHash +resetPasswordToken +resetPasswordExpires');

    if (!user) throw new AppError(400, 'This reset link is invalid or has expired');

    user.passwordHash = await bcrypt.hash(String(password), 10);
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    await user.save({ validateBeforeSave: false });

    await createNotification({
        user: user._id,
        type: 'system',
        title: 'Password changed',
        message: 'Your password was updated. Contact support if you did not make this change.',
    });

    res.json({ success: true, message: 'Password updated. You can now sign in.' });
});
