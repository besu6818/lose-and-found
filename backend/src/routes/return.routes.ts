import { Router } from 'express';
import { authorize, protect, validate } from '../middleware';
import {
    completeReturn,
    createReturn,
    listReturns,
    updateReturnStatus,
} from '../controllers/return.controller';
import {
    completeReturnRules,
    createReturnRules,
    listReturnsRules,
    updateReturnStatusRules,
} from '../utils/validators';

const router = Router();

router.post('/', protect, authorize('security', 'admin'), validate(createReturnRules), createReturn);
router.get('/', protect, validate(listReturnsRules), listReturns);
router.put(
    '/:id/status',
    protect,
    authorize('security', 'admin'),
    validate(updateReturnStatusRules),
    updateReturnStatus
);
router.put(
    '/:id/complete',
    protect,
    authorize('security', 'admin'),
    validate(completeReturnRules),
    completeReturn
);

export default router;
