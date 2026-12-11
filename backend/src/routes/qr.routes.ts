import { Router } from 'express';
import { authorize, protect } from '../middleware';
import { resolveQr } from '../controllers/qr.controller';

const router = Router();

router.get('/:token', protect, authorize('security', 'admin'), resolveQr);

export default router;
