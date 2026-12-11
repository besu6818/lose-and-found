import { Request, Response, NextFunction } from 'express';
import { validationResult, type ValidationChain } from 'express-validator';
import { AppError } from '../utils/AppError';

export const validate =
    (chains: ValidationChain[]) =>
        async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
            await Promise.all(chains.map((chain) => chain.run(req)));

            const result = validationResult(req);
            if (result.isEmpty()) {
                next();
                return;
            }

            const errors = result.array().map((error) => ({
                field: error.type === 'field' ? error.path : error.type,
                message: String(error.msg),
            }));

            next(new AppError(400, errors[0].message, errors));
        };
