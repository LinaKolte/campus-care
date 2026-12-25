import { unlink } from 'node:fs/promises';

export async function cleanupUploadedFiles(files = []) {
  const results = await Promise.allSettled(files.map(file => unlink(file.path)));
  results.forEach((result, index) => {
    if (result.status === 'rejected' && result.reason.code !== 'ENOENT') {
      console.error('Failed to clean up uploaded file:', files[index].path, result.reason);
    }
  });
}
