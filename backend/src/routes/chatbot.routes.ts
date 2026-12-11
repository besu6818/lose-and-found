import { Router } from 'express';
import { protect, validate } from '../middleware';
import { postChatMessage } from '../controllers/chatbot.controller';
import { chatMessageRules } from '../utils/validators';

const router = Router();

router.post('/', protect, validate(chatMessageRules), postChatMessage);

export default router;
