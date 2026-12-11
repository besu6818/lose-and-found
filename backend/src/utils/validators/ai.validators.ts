import { body } from 'express-validator';

export const describeRules = [
    body('itemType').optional().isIn(['LOST', 'FOUND']).withMessage('Invalid item type'),
    body('itemName').trim().isLength({ min: 2, max: 120 }).withMessage('Item name is required'),
    body('category').optional({ values: 'falsy' }).trim().isLength({ max: 80 }),
    body('color').optional({ values: 'falsy' }).trim().isLength({ max: 40 }),
    body('brand').optional({ values: 'falsy' }).trim().isLength({ max: 80 }),
    body('location').optional({ values: 'falsy' }).trim().isLength({ max: 120 }),
    body('eventDate').optional({ values: 'falsy' }).trim().isLength({ max: 40 }),
    body('notes').optional({ values: 'falsy' }).trim().isLength({ max: 600 }),
];
