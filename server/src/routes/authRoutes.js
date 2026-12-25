import { Router } from 'express';
import { z } from 'zod';
import { adminLogin, getSession, login, register, updateSession } from '../controllers/authController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { loginSchema, registerSchema } from '../validators/auth.js';

const router = Router();

router.post('/register', validate(registerSchema), asyncHandler(register));
router.post('/login', validate(loginSchema), asyncHandler(login));
router.post('/admin/login', validate(loginSchema.omit({ role: true })), asyncHandler(adminLogin));
router.get('/session', requireAuth(), asyncHandler(getSession));
router.patch('/session', requireAuth(), validate(z.object({
  name: z.string().trim().min(2).max(100)
})), asyncHandler(updateSession));

export default router;
