import { body, param, query } from 'express-validator';
import { FEEDBACK_CATEGORIES, FEEDBACK_STATUSES } from '../../config/constants';

export const createFeedbackRules = [
    body('return').optional({ values: 'falsy' }).isMongoId().withMessage('Invalid return reference'),
    body('rating')
        .isInt({ min: 1, max: 5 })
        .withMessage('Rating must be between 1 and 5')
        .toInt(),
    body('category')
        .optional({ values: 'falsy' })
        .isIn(FEEDBACK_CATEGORIES)
        .withMessage('Invalid feedback category'),
    body('message')
        .trim()
        .notEmpty()
        .withMessage('Feedback message is required')
        .isLength({ min: 5, max: 1000 })
        .withMessage('Feedback message must be between 5 and 1000 characters'),
];

export const listFeedbackRules = [
    query('status').optional({ values: 'falsy' }).isIn(FEEDBACK_STATUSES).withMessage('Invalid status'),
    query('page').optional({ values: 'falsy' }).isInt({ min: 1 }),
    query('limit').optional({ values: 'falsy' }).isInt({ min: 1, max: 50 }),
];

export const reviewFeedbackRules = [
    param('id').isMongoId().withMessage('Invalid feedback id'),
    body('status')
        .optional({ values: 'falsy' })
        .isIn(FEEDBACK_STATUSES)
        .withMessage('Invalid feedback status'),
    body('response')
        .optional({ values: 'falsy' })
        .trim()
        .isLength({ max: 1000 })
        .withMessage('Response must be at most 1000 characters'),
];
