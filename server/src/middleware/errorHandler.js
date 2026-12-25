import multer from 'multer';
import { cleanupUploadedFiles } from '../utils/cleanupUploads.js';

export async function errorHandler(error, req, res, next) {
  const uploadedFiles = Array.isArray(req.files) ? req.files : [];
  await cleanupUploadedFiles(uploadedFiles);

  if (res.headersSent) return next(error);
  if (error.status) return res.status(error.status).json({ error: error.message });
  if (error instanceof multer.MulterError) {
    return res.status(error.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({ error: error.message });
  }
  if (error.name === 'ValidationError') {
    return res.status(400).json({ error: 'Invalid data', details: Object.values(error.errors).map(item => item.message) });
  }
  if (error.code === 11000) return res.status(409).json({ error: 'A record with that value already exists' });
  console.error(error);
  res.status(500).json({ error: 'Server error' });
}
