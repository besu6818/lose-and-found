import { body, param, query } from 'express-validator';
import { CLAIM_STATUSES } from '../../config/constants';
import { isFutureDate } from '../helpers';

export const createClaimRules = [
    body('item').isMongoId().withMessage('Select a found item'),
    body('explanation')
        .trim()
        .notEmpty()
        .withMessage('Explain how the item belongs to you')
        .isLength({ min: 20, max: 2000 })
        .withMessage('Explanation must be between 20 and 2000 characters'),
    body('purchaseDate')
        .optional({ values: 'falsy' })
        .isISO8601()
        .withMessage('Provide a valid purchase date')
        .custom((value) => {
            if (isFutureDate(value)) throw new Error('Purchase date cannot be in the future');
            return true;
        }),
    body('privateDetails')
        .trim()
        .notEmpty()
        .withMessage('Provide private identifying details')
        .isLength({ min: 5, max: 1500 })
        .withMessage('Private details must be between 5 and 1500 characters'),
    body('additionalInfo')
        .optional({ values: 'falsy' })
        .trim()
        .isLength({ max: 1000 })
        .withMessage('Additional information must be at most 1000 characters'),
];

export const reviewClaimRules = [
    param('id').isMongoId().withMessage('Invalid claim id'),
    body('status')
        .isIn(['under_review', 'approved', 'rejected'])
        .withMessage('Status must be under_review, approved or rejected'),
    body('reason')
        .optional({ values: 'falsy' })
        .trim()
        .isLength({ max: 1000 })
        .withMessage('Reason must be at most 1000 characters')
        .custom((value, { req }) => {
            const status = req.body.status;
            if ((status === 'approved' || status === 'rejected') && !value) {
                throw new Error('A reason is required when approving or rejecting a claim');
            }
            return true;
        }),
    body('infoRequest')
        .optional({ values: 'falsy' })
        .trim()
        .isLength({ max: 1000 })
        .withMessage('Information request must be at most 1000 characters'),
];

export const respondInfoRules = [
    param('id').isMongoId().withMessage('Invalid claim id'),
    body('response')
        .trim()
        .notEmpty()
        .withMessage('Provide a response')
        .isLength({ min: 5, max: 1500 })
        .withMessage('Response must be between 5 and 1500 characters'),
];

export const claimIdParamRules = [param('id').isMongoId().withMessage('Invalid claim id')];

export const listClaimsRules = [
    query('status').optional({ values: 'falsy' }).isIn(CLAIM_STATUSES).withMessage('Invalid claim status'),
    query('search').optional({ values: 'falsy' }).trim().isLength({ max: 120 }),
    query('page').optional({ values: 'falsy' }).isInt({ min: 1 }),
    query('limit').optional({ values: 'falsy' }).isInt({ min: 1, max: 50 }),
];
