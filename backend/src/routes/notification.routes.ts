import { Router } from 'express';
import { protect } from '../middleware';
import {
    getPushPublicKeyHandler,
    getUnreadCount,
    listNotifications,
    markAllNotificationsRead,
    markNotificationRead,
    subscribePush,
    unsubscribePush,
} from '../controllers/notification.controller';

const router = Router();

router.use(protect);

router.get('/', listNotifications);
router.get('/unread-count', getUnreadCount);
router.get('/push/public-key', getPushPublicKeyHandler);
router.post('/push/subscribe', subscribePush);
router.delete('/push/subscribe', unsubscribePush);
router.put('/read-all', markAllNotificationsRead);
router.put('/:id/read', markNotificationRead);

export default router;
