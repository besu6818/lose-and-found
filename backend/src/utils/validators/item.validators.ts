import { body, param, query } from 'express-validator';
import { CONTACT_PREFERENCES, CUSTODY_STATUSES, ITEM_CONDITIONS, ITEM_STATUSES, ITEM_TYPES } from '../../config/constants';
import { isFutureDate } from '../helpers';

const notFutureDate = (field: string) =>
    body(field)
        .isISO8601()
        .withMessage('Provide a valid date')
        .custom((value) => {
            if (isFutureDate(value)) throw new Error('Date cannot be in the future');
            return true;
        });

const sharedItemRules = [
    body('itemName')
        .trim()
        .notEmpty()
        .withMessage('Item name is required')
        .isLength({ min: 2, max: 120 })
        .withMessage('Item name must be between 2 and 120 characters'),
    body('category').isMongoId().withMessage('Select a category'),
    body('description')
        .trim()
        .notEmpty()
        .withMessage('Description is required')
        .isLength({ min: 10, max: 2000 })
        .withMessage('Description must be between 10 and 2000 characters'),
    body('color')
        .trim()
        .notEmpty()
        .withMessage('Color is required')
        .isLength({ max: 40 })
        .withMessage('Color must be at most 40 characters'),
    body('brand')
        .optional({ values: 'falsy' })
        .trim()
        .isLength({ max: 80 })
        .withMessage('Brand must be at most 80 characters'),
    body('location').isMongoId().withMessage('Select a location'),
    body('privateDetails')
        .optional({ values: 'falsy' })
        .trim()
        .isLength({ max: 1500 })
        .withMessage('Private details must be at most 1500 characters'),
];

export const createLostItemRules = [
    ...sharedItemRules,
    notFutureDate('eventDate'),
    body('contactPreference')
        .optional({ values: 'falsy' })
        .isIn(CONTACT_PREFERENCES)
        .withMessage('Choose a valid contact preference'),
];

export const createFoundItemRules = [
    ...sharedItemRules,
    notFutureDate('eventDate'),
    body('itemCondition')
        .optional({ values: 'falsy' })
        .isIn(ITEM_CONDITIONS)
        .withMessage('Choose a valid item condition'),
    body('handedToSecurity')
        .optional({ values: 'falsy' })
        .custom((value) => ['true', 'false', true, false].includes(value))
        .withMessage('handedToSecurity must be true or false'),
    body('custodyLocation')
        .optional({ values: 'falsy' })
        .trim()
        .isLength({ max: 200 })
        .withMessage('Custody location must be at most 200 characters'),
];

export const updateItemRules = [
    param('id').isMongoId().withMessage('Invalid item id'),
    body('itemName')
        .optional()
        .trim()
        .isLength({ min: 2, max: 120 })
        .withMessage('Item name must be between 2 and 120 characters'),
    body('category').optional().isMongoId().withMessage('Select a category'),
    body('description')
        .optional()
        .trim()
        .isLength({ min: 10, max: 2000 })
        .withMessage('Description must be between 10 and 2000 characters'),
    body('color').optional().trim().isLength({ max: 40 }).withMessage('Color must be at most 40 characters'),
    body('brand').optional({ values: 'falsy' }).trim().isLength({ max: 80 }),
    body('location').optional().isMongoId().withMessage('Select a location'),
    body('eventDate')
        .optional()
        .isISO8601()
        .withMessage('Provide a valid date')
        .custom((value) => {
            if (isFutureDate(value)) throw new Error('Date cannot be in the future');
            return true;
        }),
    body('privateDetails').optional({ values: 'falsy' }).trim().isLength({ max: 1500 }),
    body('contactPreference').optional({ values: 'falsy' }).isIn(CONTACT_PREFERENCES),
    body('itemCondition').optional({ values: 'falsy' }).isIn(ITEM_CONDITIONS),
    body('custodyLocation').optional({ values: 'falsy' }).trim().isLength({ max: 200 }),
    body('handedToSecurity')
        .optional({ values: 'falsy' })
        .custom((value) => ['true', 'false', true, false].includes(value)),
    body('itemStatus').optional().isIn(ITEM_STATUSES).withMessage('Invalid item status'),
];

export const updateCustodyRules = [
    param('id').isMongoId().withMessage('Invalid item id'),
    body('custodyStatus').isIn(CUSTODY_STATUSES).withMessage('Invalid custody status'),
    body('custodyLocation')
        .optional({ values: 'falsy' })
        .trim()
        .isLength({ max: 200 })
        .withMessage('Custody location must be at most 200 characters'),
    body('assignedTo').optional({ values: 'falsy' }).isMongoId().withMessage('Invalid officer id'),
    body('note')
        .optional({ values: 'falsy' })
        .trim()
        .isLength({ max: 500 })
        .withMessage('Note must be at most 500 characters'),
];

export const assignItemRules = [
    param('id').isMongoId().withMessage('Invalid item id'),
    body('officerId').isMongoId().withMessage('Select a security officer'),
];

export const flagItemRules = [
    param('id').isMongoId().withMessage('Invalid item id'),
    body('isSuspicious')
        .custom((value) => ['true', 'false', true, false].includes(value))
        .withMessage('isSuspicious must be true or false'),
    body('flagReason')
        .optional({ values: 'falsy' })
        .trim()
        .isLength({ max: 500 })
        .withMessage('Reason must be at most 500 characters'),
];

export const itemIdParamRules = [param('id').isMongoId().withMessage('Invalid item id')];

export const listItemsRules = [
    query('type').optional({ values: 'falsy' }).isIn(ITEM_TYPES).withMessage('Invalid item type'),
    query('category').optional({ values: 'falsy' }).isMongoId().withMessage('Invalid category'),
    query('location').optional({ values: 'falsy' }).isMongoId().withMessage('Invalid location'),
    query('status').optional({ values: 'falsy' }).isIn(ITEM_STATUSES).withMessage('Invalid status'),
    query('custodyStatus')
        .optional({ values: 'falsy' })
        .isIn(CUSTODY_STATUSES)
        .withMessage('Invalid custody status'),
    query('assignedTo')
        .optional({ values: 'falsy' })
        .custom((value) => value === 'me' || /^[a-f\d]{24}$/i.test(String(value)))
        .withMessage('Invalid assigned officer'),
    query('sort').optional({ values: 'falsy' }).isIn(['newest', 'oldest']).withMessage('Invalid sort option'),
    query('dateFrom').optional({ values: 'falsy' }).isISO8601().withMessage('Invalid start date'),
    query('dateTo').optional({ values: 'falsy' }).isISO8601().withMessage('Invalid end date'),
    query('search').optional({ values: 'falsy' }).trim().isLength({ max: 120 }),
    query('page').optional({ values: 'falsy' }).isInt({ min: 1 }).withMessage('Invalid page'),
    query('limit').optional({ values: 'falsy' }).isInt({ min: 1, max: 50 }).withMessage('Invalid limit'),
];
