import { Router } from 'express';
import { authorize, optionalAuth, protect, uploadItemImages, validate } from '../middleware';
import {
    assignItem,
    createFoundItem,
    createLostItem,
    deleteItem,
    flagItem,
    getCustodyHistory,
    getItemById,
    getMyItems,
    listItems,
    restoreItem,
    updateCustody,
    updateItem,
    withdrawItem,
} from '../controllers/item.controller';
import {
    assignItemRules,
    createFoundItemRules,
    createLostItemRules,
    flagItemRules,
    itemIdParamRules,
    listItemsRules,
    updateCustodyRules,
    updateItemRules,
} from '../utils/validators';
import { getItemQr } from '../controllers/qr.controller';

const router = Router();

router.get('/', optionalAuth, validate(listItemsRules), listItems);
router.get('/my', protect, getMyItems);

router.post('/lost', protect, uploadItemImages, validate(createLostItemRules), createLostItem);
router.post('/found', protect, uploadItemImages, validate(createFoundItemRules), createFoundItem);

router.get('/:id', optionalAuth, getItemById);
router.put('/:id', protect, validate(updateItemRules), updateItem);
router.put('/:id/withdraw', protect, validate(itemIdParamRules), withdrawItem);
router.put(
    '/:id/custody',
    protect,
    authorize('security', 'admin'),
    validate(updateCustodyRules),
    updateCustody
);
router.get(
    '/:id/custody-history',
    protect,
    authorize('security', 'admin'),
    validate(itemIdParamRules),
    getCustodyHistory
);
router.get(
    '/:id/qr',
    protect,
    authorize('security', 'admin'),
    validate(itemIdParamRules),
    getItemQr
);
router.put('/:id/assign', protect, authorize('admin'), validate(assignItemRules), assignItem);
router.put(
    '/:id/flag',
    protect,
    authorize('security', 'admin'),
    validate(flagItemRules),
    flagItem
);
router.delete('/:id', protect, authorize('admin'), validate(itemIdParamRules), deleteItem);
router.put('/:id/restore', protect, authorize('admin'), validate(itemIdParamRules), restoreItem);

export default router;
