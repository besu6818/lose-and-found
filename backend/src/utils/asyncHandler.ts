import { Request, Response, NextFunction, RequestHandler } from 'express';

type AsyncHandler<Req extends Request = Request> = (
    req: Req,
    res: Response,
    next: NextFunction
) => Promise<unknown>;

/** Wraps async route handlers so rejected promises reach the error middleware. */
export const asyncHandler =
    <Req extends Request = Request>(fn: AsyncHandler<Req>): RequestHandler =>
        (req, res, next) => {
            Promise.resolve(fn(req as Req, res, next)).catch(next);
        };
