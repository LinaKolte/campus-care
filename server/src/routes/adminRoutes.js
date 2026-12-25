import { Router } from 'express';
import { z } from 'zod';
import { createManagedUser, listUsers, updateManagedUser } from '../controllers/userController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();
const createUserSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254),
  password: z.string().min(8).max(128),
  role: z.enum(['student', 'faculty', 'staff']),
  department: z.string().trim().max(100).optional().default('')
});
const updateUserSchema = z.object({
  role: z.enum(['student', 'faculty', 'staff']).optional(),
  department: z.string().trim().max(100).optional(),
  isActive: z.boolean().optional()
}).strict().refine(value => Object.keys(value).length > 0, 'At least one field is required');
const userParamsSchema = z.object({ id: z.string().regex(/^[a-f\d]{24}$/i) });

router.use(requireAuth('admin'));
router.get('/users', asyncHandler(listUsers));
router.post('/users', validate(createUserSchema), asyncHandler(createManagedUser));
router.patch('/users/:id', validate(userParamsSchema, 'params'), validate(updateUserSchema), asyncHandler(updateManagedUser));

export default router;
