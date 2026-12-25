import test from 'node:test';
import assert from 'node:assert/strict';
import { loginSchema, registerSchema } from '../src/validators/auth.js';

const credentials = { email: 'person@college.edu', password: 'valid-password' };

test('public login and registration accept only student and faculty roles', () => {
  for (const role of ['student', 'faculty']) {
    assert.equal(loginSchema.safeParse({ ...credentials, role }).success, true);
    assert.equal(registerSchema.safeParse({ ...credentials, name: 'College User', role }).success, true);
  }

  assert.equal(loginSchema.safeParse({ ...credentials, role: 'staff' }).success, false);
  assert.equal(registerSchema.safeParse({ ...credentials, name: 'College User', role: 'staff' }).success, false);
  assert.equal(registerSchema.safeParse({ ...credentials, name: 'College User', role: 'admin' }).success, false);
});

test('separate admin login still validates credentials without a public role', () => {
  assert.equal(loginSchema.omit({ role: true }).safeParse(credentials).success, true);
});
