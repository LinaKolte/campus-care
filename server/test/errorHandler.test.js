import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { errorHandler } from '../src/middleware/errorHandler.js';
import { validate } from '../src/middleware/validate.js';
import { z } from 'zod';

test('removes uploaded files when request validation fails', async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'campuscare-upload-'));
  const filePath = path.join(directory, 'rejected.pdf');
  await writeFile(filePath, 'temporary upload');
  const response = {
    headersSent: false,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    }
  };

  try {
    await errorHandler(Object.assign(new Error('Invalid input'), { status: 400 }), {
      files: [{ path: filePath }]
    }, response, assert.fail);

    await assert.rejects(readFile(filePath), { code: 'ENOENT' });
    assert.equal(response.statusCode, 400);
    assert.deepEqual(response.body, { error: 'Invalid input' });
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test('removes uploaded files when request schema validation fails', async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'campuscare-validation-'));
  const filePath = path.join(directory, 'rejected.pdf');
  await writeFile(filePath, 'temporary upload');
  const response = {
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    }
  };

  try {
    await validate(z.object({ title: z.string().min(3) }))({
      body: { title: 'x' },
      files: [{ path: filePath }]
    }, response, assert.fail);

    await assert.rejects(readFile(filePath), { code: 'ENOENT' });
    assert.equal(response.statusCode, 400);
    assert.equal(response.body.error, 'Invalid input');
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
