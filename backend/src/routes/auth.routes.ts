import { Router } from 'express';
import { authLimiter, protect, validate } from '../middleware';
import {
    forgotPassword,
    getMe,
    login,
    logout,
    register,
    resetPassword,
} from '../controllers/auth.controller';
import {
    forgotPasswordRules,
    loginRules,
    registerRules,
    resetPasswordRules,
} from '../utils/validators';

const router = Router();

router.post('/register', authLimiter, validate(registerRules), register);
router.post('/login', authLimiter, validate(loginRules), login);
router.post('/logout', logout);
router.get('/me', protect, getMe);
router.post('/forgot-password', authLimiter, validate(forgotPasswordRules), forgotPassword);
router.post('/reset-password', authLimiter, validate(resetPasswordRules), resetPassword);

export default router;
