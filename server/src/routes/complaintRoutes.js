import { Router } from 'express';
import { z } from 'zod';
import {
  createComplaint,
  downloadAttachment,
  getComplaint,
  getAnalytics,
  listComplaints,
  submitFeedback,
  updateComplaint
} from '../controllers/complaintController.js';
import { requireAuth } from '../middleware/auth.js';
import { complaintUpload } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { createComplaintSchema, feedbackSchema, updateComplaintSchema } from '../validators/complaints.js';

const router = Router();
const ticketParams = z.object({ id: z.string().regex(/^CC-\d+$/i) });
const attachmentParams = ticketParams.extend({ filename: z.string().min(1).max(64) });

router.get('/', requireAuth(), asyncHandler(listComplaints));
router.get('/:id', requireAuth(), validate(ticketParams, 'params'), asyncHandler(getComplaint));
router.get('/:id/attachments/:filename', requireAuth(), validate(attachmentParams, 'params'), asyncHandler(downloadAttachment));
router.post(
  '/',
  requireAuth('student', 'faculty'),
  complaintUpload.array('files', 5),
  validate(createComplaintSchema),
  asyncHandler(createComplaint)
);
router.get('/admin/analytics', requireAuth('admin'), asyncHandler(getAnalytics));
router.post('/:id/feedback', requireAuth('student', 'faculty'), validate(ticketParams, 'params'), validate(feedbackSchema), asyncHandler(submitFeedback));
router.patch('/:id', requireAuth(), validate(ticketParams, 'params'), validate(updateComplaintSchema), asyncHandler(updateComplaint));

export default router;
