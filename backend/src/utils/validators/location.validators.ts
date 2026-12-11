import { body, param } from 'express-validator';

export const locationIdParamRules = [param('id').isMongoId().withMessage('Invalid location id')];

export const createLocationRules = [
    body('name')
        .trim()
        .notEmpty()
        .withMessage('Location name is required')
        .isLength({ min: 2, max: 120 })
        .withMessage('Location name must be between 2 and 120 characters'),
    body('code')
        .optional({ values: 'falsy' })
        .trim()
        .isLength({ max: 20 })
        .withMessage('Code must be at most 20 characters'),
    body('building')
        .optional({ values: 'falsy' })
        .trim()
        .isLength({ max: 120 })
        .withMessage('Building must be at most 120 characters'),
    body('description')
        .optional({ values: 'falsy' })
        .trim()
        .isLength({ max: 300 })
        .withMessage('Description must be at most 300 characters'),
    body('isActive')
        .optional({ values: 'falsy' })
        .custom((value) => ['true', 'false', true, false].includes(value))
        .withMessage('isActive must be true or false'),
    body('latitude')
        .optional({ values: 'null' })
        .isFloat({ min: -90, max: 90 })
        .withMessage('Latitude must be between -90 and 90')
        .toFloat(),
    body('longitude')
        .optional({ values: 'null' })
        .isFloat({ min: -180, max: 180 })
        .withMessage('Longitude must be between -180 and 180')
        .toFloat(),
];

export const updateLocationRules = [
    ...locationIdParamRules,
    body('name')
        .optional()
        .trim()
        .isLength({ min: 2, max: 120 })
        .withMessage('Location name must be between 2 and 120 characters'),
    body('code').optional({ values: 'falsy' }).trim().isLength({ max: 20 }),
    body('building').optional({ values: 'falsy' }).trim().isLength({ max: 120 }),
    body('description').optional({ values: 'falsy' }).trim().isLength({ max: 300 }),
    body('isActive')
        .optional({ values: 'falsy' })
        .custom((value) => ['true', 'false', true, false].includes(value)),
    body('latitude')
        .optional({ values: 'null' })
        .isFloat({ min: -90, max: 90 })
        .withMessage('Latitude must be between -90 and 90')
        .toFloat(),
    body('longitude')
        .optional({ values: 'null' })
        .isFloat({ min: -180, max: 180 })
        .withMessage('Longitude must be between -180 and 180')
        .toFloat(),
];
