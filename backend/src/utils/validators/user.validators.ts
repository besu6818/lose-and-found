import { body, param, query } from 'express-validator';
import { ROLES } from '../../config/constants';

export const adminUserIdParamRules = [param('id').isMongoId().withMessage('Invalid user id')];

export const listUsersRules = [
    query('role').optional({ values: 'falsy' }).isIn(ROLES).withMessage('Invalid role'),
    query('search').optional({ values: 'falsy' }).trim().isLength({ max: 120 }),
    query('page').optional({ values: 'falsy' }).isInt({ min: 1 }),
    query('limit').optional({ values: 'falsy' }).isInt({ min: 1, max: 50 }),
];

export const createStaffRules = [
    body('fullName')
        .trim()
        .notEmpty()
        .withMessage('Full name is required')
        .isLength({ min: 2, max: 100 }),
    body('email').trim().isEmail().withMessage('Enter a valid email address'),
    body('phone')
        .trim()
        .notEmpty()
        .withMessage('Phone number is required')
        .matches(/^[0-9+\-\s()]{7,20}$/)
        .withMessage('Enter a valid phone number'),
    body('organizationId').optional({ values: 'falsy' }).trim().isLength({ max: 50 }),
    body('role').isIn(['security', 'admin']).withMessage('Role must be security or admin'),
    body('password')
        .isLength({ min: 8, max: 72 })
        .withMessage('Password must be at least 8 characters')
        .matches(/[A-Za-z]/)
        .withMessage('Password must contain at least one letter')
        .matches(/[0-9]/)
        .withMessage('Password must contain at least one number'),
];

export const updateUserRules = [
    ...adminUserIdParamRules,
    body('role').optional().isIn(ROLES).withMessage('Invalid role'),
    body('isActive')
        .optional({ values: 'falsy' })
        .custom((value) => ['true', 'false', true, false].includes(value))
        .withMessage('isActive must be true or false'),
    body('fullName').optional().trim().isLength({ min: 2, max: 100 }),
    body('phone')
        .optional()
        .trim()
        .matches(/^[0-9+\-\s()]{7,20}$/)
        .withMessage('Enter a valid phone number'),
];

export const universityIdRules = [
    body('universityId')
        .trim()
        .notEmpty()
        .withMessage('University ID is required')
        .isLength({ min: 4, max: 30 })
        .withMessage('University ID must be between 4 and 30 characters')
        .matches(/^[A-Za-z0-9/-]+$/)
        .withMessage('University ID may contain letters, numbers, dashes and slashes only'),
];

export const reviewVerificationRules = [
    ...adminUserIdParamRules,
    body('decision')
        .isIn(['verified', 'rejected'])
        .withMessage('Decision must be verified or rejected'),
    body('note').optional({ values: 'falsy' }).trim().isLength({ max: 300 }),
];

export const updateSettingsRules = [    body('organizationName')
        .optional()
        .trim()
        .isLength({ min: 2, max: 150 })
        .withMessage('Organization name must be between 2 and 150 characters'),
    body('allowRegistration')
        .optional({ values: 'falsy' })
        .custom((value) => ['true', 'false', true, false].includes(value)),
    body('matchThreshold')
        .optional()
        .isInt({ min: 0, max: 100 })
        .withMessage('Match threshold must be between 0 and 100'),
    body('imageMatchWeight')
        .optional()
        .isInt({ min: 0, max: 50 })
        .withMessage('Image match weight must be between 0 and 50'),
    body('maxImagesPerItem').optional().isInt({ min: 1, max: 5 }),
    body('claimAutoCloseDays').optional().isInt({ min: 1, max: 365 }),
    body('contactEmail').optional({ values: 'falsy' }).trim().isEmail().withMessage('Enter a valid email'),
    body('maintenanceNotice').optional({ values: 'falsy' }).trim().isLength({ max: 500 }),
];

export const broadcastRules = [
    body('title')
        .trim()
        .notEmpty()
        .withMessage('Title is required')
        .isLength({ min: 3, max: 150 }),
    body('message')
        .trim()
        .notEmpty()
        .withMessage('Message is required')
        .isLength({ min: 5, max: 1000 }),
    body('role')
        .optional({ values: 'falsy' })
        .isIn([...ROLES, 'all'])
        .withMessage('Invalid target role'),
];
