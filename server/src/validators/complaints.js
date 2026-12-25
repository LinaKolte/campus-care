import { z } from 'zod';

export const createComplaintSchema = z.object({
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().min(10).max(5000),
  place: z.string().trim().min(2).max(160),
  category: z.string().trim().max(80).optional(),
  dept: z.string().trim().max(100).optional(),
  priority: z.enum(['Low', 'Medium', 'High', 'Critical']).optional()
});

export const updateComplaintSchema = z.object({
  dept: z.string().trim().min(2).max(100).optional(),
  department: z.string().trim().min(2).max(100).optional(),
  priority: z.enum(['Low', 'Medium', 'High', 'Critical']).optional(),
  status: z.enum(['Submitted', 'Assigned', 'In Progress', 'Resolved', 'Closed', 'Rejected']).optional(),
  note: z.string().trim().max(2000).optional(),
  reason: z.string().trim().max(2000).optional(),
  assignedTo: z.string().regex(/^[a-f\d]{24}$/i).nullable().optional()
}).strict().refine(value => Object.keys(value).length > 0, 'At least one field is required');

export const feedbackSchema = z.object({
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().max(2000).optional().default('')
});

