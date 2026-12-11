import { Router } from 'express';
import { authorize, protect, validate } from '../middleware';
import {
    broadcastNotification,
    createStaff,
    exportAnalyticsPdf,
    exportClaimsCsv,
    exportItemsCsv,
    getAdminDashboard,
    getAnalytics,
    getRetentionStatus,
    getSystemSettings,
    listAllNotifications,
    listAuditLogs,
    listUsers,
    listVerifications,
    reviewVerification,
    runRetentionNow,
    updateSystemSettings,
    updateUser,
} from '../controllers/admin.controller';
import {
    listFeedback as listFeedbacks,
    respondFeedback,
} from '../controllers/feedback.controller';
import {
    broadcastRules,
    createStaffRules,
    listFeedbackRules,
    listUsersRules,
    reviewFeedbackRules,
    reviewVerificationRules,
    updateSettingsRules,
    updateUserRules,
} from '../utils/validators';

const router = Router();

router.use(protect, authorize('admin'));

router.get('/dashboard', getAdminDashboard);
router.get('/analytics', getAnalytics);

router.get('/users', validate(listUsersRules), listUsers);
router.post('/users', validate(createStaffRules), createStaff);
router.put('/users/:id', validate(updateUserRules), updateUser);

router.get('/verifications', listVerifications);
router.patch('/verifications/:id', validate(reviewVerificationRules), reviewVerification);

router.get('/feedback', validate(listFeedbackRules), listFeedbacks);
router.patch('/feedback/:id', validate(reviewFeedbackRules), respondFeedback);

router.get('/audit-logs', listAuditLogs);

router.get('/settings', getSystemSettings);
router.put('/settings', validate(updateSettingsRules), updateSystemSettings);

router.get('/exports/items.csv', exportItemsCsv);
router.get('/exports/claims.csv', exportClaimsCsv);
router.get('/exports/analytics.pdf', exportAnalyticsPdf);
router.get('/retention/status', getRetentionStatus);
router.post('/retention/run', runRetentionNow);

router.get('/notifications', listAllNotifications);
router.post('/notifications/broadcast', validate(broadcastRules), broadcastNotification);

export default router;
