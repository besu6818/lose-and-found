import type { Response } from 'express';
import { asyncHandler } from '../utils';
import { chatReply } from '../services';
import type { AuthRequest } from '../middleware';

export const postChatMessage = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const reply = await chatReply(req.user!, req.body.message);
    res.json({ success: true, data: reply });
});
