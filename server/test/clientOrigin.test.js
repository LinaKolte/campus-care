import test from 'node:test';
import assert from 'node:assert/strict';
import { isAllowedClientOrigin } from '../src/config/clientOrigin.js';

const originalEnv = {
  clientOrigin: process.env.CLIENT_ORIGIN,
  nodeEnv: process.env.NODE_ENV
};

test.after(() => {
  if (originalEnv.clientOrigin === undefined) delete process.env.CLIENT_ORIGIN;
  else process.env.CLIENT_ORIGIN = originalEnv.clientOrigin;
  if (originalEnv.nodeEnv === undefined) delete process.env.NODE_ENV;
  else process.env.NODE_ENV = originalEnv.nodeEnv;
});

test('allows local Vite fallback ports during development', () => {
  process.env.NODE_ENV = 'development';
  delete process.env.CLIENT_ORIGIN;

  assert.equal(isAllowedClientOrigin('http://localhost:5175'), true);
  assert.equal(isAllowedClientOrigin('http://127.0.0.1:5174'), true);
  assert.equal(isAllowedClientOrigin('https://untrusted.example'), false);
});

test('restricts production requests to configured origins', () => {
  process.env.NODE_ENV = 'production';
  process.env.CLIENT_ORIGIN = 'https://campus.example,https://admin.campus.example';

  assert.equal(isAllowedClientOrigin('https://campus.example'), true);
  assert.equal(isAllowedClientOrigin('https://admin.campus.example'), true);
  assert.equal(isAllowedClientOrigin('http://localhost:5175'), false);
});
