import { Router } from 'express';
import { authorize, protect, uploadAiImages, validate } from '../middleware';
import {
    analyzeUpload,
    compareUploads,
    generateDescription,
    getAiStatus,
    getMatchingSettings,
} from '../controllers/ai.controller';
import { describeRules } from '../utils/validators';

const router = Router();

router.get('/health', protect, getAiStatus);
router.get('/matching-settings', protect, authorize('security', 'admin'), getMatchingSettings);
router.post('/analyze', protect, uploadAiImages, analyzeUpload);
router.post('/similarity', protect, uploadAiImages, compareUploads);
router.post('/describe', protect, validate(describeRules), generateDescription);

export default router;
