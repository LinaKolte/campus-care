import test from 'node:test';
import assert from 'node:assert/strict';
import { applyOwnerStatusTransition } from '../src/controllers/complaintController.js';

test('owner can reopen a resolved complaint and status changes to Submitted', () => {
  const complaint = { status: 'Resolved' };

  assert.equal(applyOwnerStatusTransition(complaint, { status: 'Submitted', reason: 'Issue persists' }), true);
  assert.equal(complaint.status, 'Submitted');
  assert.equal(complaint.reason, 'Issue persists');
});

test('owner can cancel a newly submitted complaint', () => {
  const complaint = { status: 'Submitted' };

  assert.equal(applyOwnerStatusTransition(complaint, { status: 'Rejected' }), true);
  assert.equal(complaint.status, 'Rejected');
  assert.equal(complaint.reason, 'Cancelled by submitter');
});

test('owner cannot use unsupported status transitions', () => {
  const complaint = { status: 'In Progress', reason: 'Existing reason' };

  assert.equal(applyOwnerStatusTransition(complaint, { status: 'Submitted' }), false);
  assert.equal(complaint.status, 'In Progress');
  assert.equal(complaint.reason, 'Existing reason');
});
