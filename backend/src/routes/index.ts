import { Router } from 'express';
import { protect } from '../middleware';
import healthRoutes from './health.routes';
import authRoutes from './auth.routes';
import userRoutes from './user.routes';
import itemRoutes from './item.routes';
import categoryRoutes from './category.routes';
import locationRoutes from './location.routes';
import claimRoutes from './claim.routes';
import matchRoutes from './match.routes';
import returnRoutes from './return.routes';
import notificationRoutes from './notification.routes';
import adminRoutes from './admin.routes';
import qrRoutes from './qr.routes';
import aiRoutes from './ai.routes';
import chatbotRoutes from './chatbot.routes';
import feedbackRoutes from './feedback.routes';
import { getPublicSettings, getRoleDashboard } from '../controllers/admin.controller';

const router = Router();

router.use('/', healthRoutes);
router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/items', itemRoutes);
router.use('/categories', categoryRoutes);
router.use('/locations', locationRoutes);
router.use('/claims', claimRoutes);
router.use('/matches', matchRoutes);
router.use('/returns', returnRoutes);
router.use('/notifications', notificationRoutes);
router.use('/admin', adminRoutes);
router.use('/qr', qrRoutes);
router.use('/ai', aiRoutes);
router.use('/chatbot', chatbotRoutes);
router.use('/feedback', feedbackRoutes);

router.get('/dashboard', protect, getRoleDashboard);
router.get('/settings', getPublicSettings);

export default router;
