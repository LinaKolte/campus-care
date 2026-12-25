import test from 'node:test';
import assert from 'node:assert/strict';
import { isValidAttachmentFilename } from '../src/controllers/complaintController.js';

test('accepts UUID and timestamp upload filenames', () => {
  assert.equal(isValidAttachmentFilename('f1b2c3d4-1234-4567-89ab-cdef12345678.pdf'), true);
  assert.equal(isValidAttachmentFilename('1798117735516.jpg'), true);
});

test('rejects path traversal and unsupported attachment names', () => {
  assert.equal(isValidAttachmentFilename('../secret.jpg'), false);
  assert.equal(isValidAttachmentFilename('photo.exe'), false);
  assert.equal(isValidAttachmentFilename('nested/photo.jpg'), false);
});
