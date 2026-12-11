import { body, param } from 'express-validator';

export const categoryIdParamRules = [param('id').isMongoId().withMessage('Invalid category id')];

export const createCategoryRules = [
    body('name')
        .trim()
        .notEmpty()
        .withMessage('Category name is required')
        .isLength({ min: 2, max: 80 })
        .withMessage('Category name must be between 2 and 80 characters'),
    body('description')
        .optional({ values: 'falsy' })
        .trim()
        .isLength({ max: 300 })
        .withMessage('Description must be at most 300 characters'),
    body('icon')
        .optional({ values: 'falsy' })
        .trim()
        .isLength({ max: 50 })
        .withMessage('Icon must be at most 50 characters'),
    body('isActive')
        .optional({ values: 'falsy' })
        .custom((value) => ['true', 'false', true, false].includes(value))
        .withMessage('isActive must be true or false'),
];

export const updateCategoryRules = [
    ...categoryIdParamRules,
    body('name')
        .optional()
        .trim()
        .isLength({ min: 2, max: 80 })
        .withMessage('Category name must be between 2 and 80 characters'),
    body('description').optional({ values: 'falsy' }).trim().isLength({ max: 300 }),
    body('icon').optional({ values: 'falsy' }).trim().isLength({ max: 50 }),
    body('isActive')
        .optional({ values: 'falsy' })
        .custom((value) => ['true', 'false', true, false].includes(value)),
];
