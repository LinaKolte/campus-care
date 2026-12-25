import { cleanupUploadedFiles } from '../utils/cleanupUploads.js';

export function validate(schema, source = 'body') {
  return async (req, res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      await cleanupUploadedFiles(req.files);
      return res.status(400).json({
        error: 'Invalid input',
        details: result.error.issues.map(issue => ({ field: issue.path.join('.'), message: issue.message }))
      });
    }
    req[source] = result.data;
    next();
  };
}
