import { Router } from 'express';
import { protect, validate } from '../middleware';
import { createFeedback, listMyFeedback } from '../controllers/feedback.controller';
import { createFeedbackRules } from '../utils/validators';

const router = Router();

router.use(protect);

router.post('/', validate(createFeedbackRules), createFeedback);
router.get('/mine', listMyFeedback);

export default router;
