import { Router } from 'express';
import { authorize, optionalAuth, protect, validate } from '../middleware';
import {
    createCategory,
    deleteCategory,
    getCategory,
    listCategories,
    updateCategory,
} from '../controllers/category.controller';
import {
    categoryIdParamRules,
    createCategoryRules,
    updateCategoryRules,
} from '../utils/validators';

const router = Router();

router.get('/', optionalAuth, listCategories);
router.get('/:id', validate(categoryIdParamRules), getCategory);

router.post('/', protect, authorize('admin'), validate(createCategoryRules), createCategory);
router.put('/:id', protect, authorize('admin'), validate(updateCategoryRules), updateCategory);
router.delete('/:id', protect, authorize('admin'), validate(categoryIdParamRules), deleteCategory);

export default router;
