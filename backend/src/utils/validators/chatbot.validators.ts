import { body } from 'express-validator';

export const chatMessageRules = [
    body('message')
        .isString()
        .withMessage('Message is required')
        .trim()
        .isLength({ min: 1, max: 500 })
        .withMessage('Message must be between 1 and 500 characters'),
];
