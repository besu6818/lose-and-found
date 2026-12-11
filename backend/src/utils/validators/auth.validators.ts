import { body } from 'express-validator';

const passwordRules = (field: string) =>
    body(field)
        .isLength({ min: 8, max: 72 })
        .withMessage('Password must be at least 8 characters')
        .matches(/[A-Za-z]/)
        .withMessage('Password must contain at least one letter')
        .matches(/[0-9]/)
        .withMessage('Password must contain at least one number');

const confirmMatches = (passwordField: string) =>
    body('confirmPassword').custom((value, { req }) => {
        if (value !== req.body[passwordField]) {
            throw new Error('Passwords do not match');
        }
        return true;
    });

export const registerRules = [
    body('fullName')
        .trim()
        .notEmpty()
        .withMessage('Full name is required')
        .isLength({ min: 2, max: 100 })
        .withMessage('Full name must be between 2 and 100 characters'),
    body('email').trim().isEmail().withMessage('Enter a valid email address'),
    body('phone')
        .trim()
        .notEmpty()
        .withMessage('Phone number is required')
        .matches(/^[0-9+\-\s()]{7,20}$/)
        .withMessage('Enter a valid phone number'),
    body('organizationId')
        .optional({ values: 'falsy' })
        .trim()
        .isLength({ max: 50 })
        .withMessage('Organization ID must be at most 50 characters'),
    passwordRules('password'),
    confirmMatches('password'),
];

export const loginRules = [
    body('email').trim().isEmail().withMessage('Enter a valid email address'),
    body('password').notEmpty().withMessage('Password is required'),
];

export const forgotPasswordRules = [
    body('email').trim().isEmail().withMessage('Enter a valid email address'),
];

export const resetPasswordRules = [
    body('token').trim().notEmpty().withMessage('Reset token is required'),
    passwordRules('password'),
    confirmMatches('password'),
];

export const updateProfileRules = [
    body('fullName')
        .optional()
        .trim()
        .notEmpty()
        .withMessage('Full name cannot be empty')
        .isLength({ min: 2, max: 100 })
        .withMessage('Full name must be between 2 and 100 characters'),
    body('phone')
        .optional()
        .trim()
        .matches(/^[0-9+\-\s()]{7,20}$/)
        .withMessage('Enter a valid phone number'),
    body('organizationId')
        .optional({ values: 'falsy' })
        .trim()
        .isLength({ max: 50 })
        .withMessage('Organization ID must be at most 50 characters'),
    body('notificationPreferences.inApp').optional().isBoolean().toBoolean(),
    body('notificationPreferences.email').optional().isBoolean().toBoolean(),
    body('notificationPreferences.sms').optional().isBoolean().toBoolean(),
    body('notificationPreferences.push').optional().isBoolean().toBoolean(),
    body('language').optional().isIn(['en', 'am', 'om']).withMessage('Unsupported language'),
];

export const changePasswordRules = [
    body('currentPassword').notEmpty().withMessage('Current password is required'),
    passwordRules('newPassword'),
    confirmMatches('newPassword'),
];
