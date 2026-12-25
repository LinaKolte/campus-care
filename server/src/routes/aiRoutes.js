import { Router } from 'express';
import { assistantReply, listAssistantHistory } from '../controllers/aiController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { z } from 'zod';

const router = Router();

router.get('/api/assistant/history', requireAuth(), asyncHandler(listAssistantHistory));
router.post('/api/assistant', requireAuth(), validate(z.object({ question: z.string().trim().min(1).max(2000) })), asyncHandler(assistantReply));

export default router;
