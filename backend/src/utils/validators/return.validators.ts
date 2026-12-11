import { body, param, query } from 'express-validator';
import { RETURN_STATUSES } from '../../config/constants';

export const createReturnRules = [
    body('claim').isMongoId().withMessage('Select an approved claim'),
    body('collectionLocation')
        .trim()
        .notEmpty()
        .withMessage('Collection location is required')
        .isLength({ max: 200 })
        .withMessage('Collection location must be at most 200 characters'),
    body('scheduledDate').isISO8601().withMessage('Provide a valid collection date'),
    body('handledBy').optional({ values: 'falsy' }).isMongoId().withMessage('Invalid officer id'),
    body('notes')
        .optional({ values: 'falsy' })
        .trim()
        .isLength({ max: 500 })
        .withMessage('Notes must be at most 500 characters'),
];

export const updateReturnStatusRules = [
    param('id').isMongoId().withMessage('Invalid return id'),
    body('status')
        .isIn(['ready_for_collection', 'cancelled'])
        .withMessage('Status must be ready_for_collection or cancelled'),
    body('notes')
        .optional({ values: 'falsy' })
        .trim()
        .isLength({ max: 500 })
        .withMessage('Notes must be at most 500 characters'),
];

export const completeReturnRules = [
    param('id').isMongoId().withMessage('Invalid return id'),
    body('notes')
        .optional({ values: 'falsy' })
        .trim()
        .isLength({ max: 500 })
        .withMessage('Notes must be at most 500 characters'),
];

export const listReturnsRules = [
    query('status').optional({ values: 'falsy' }).isIn(RETURN_STATUSES).withMessage('Invalid return status'),
    query('page').optional({ values: 'falsy' }).isInt({ min: 1 }),
    query('limit').optional({ values: 'falsy' }).isInt({ min: 1, max: 50 }),
];
