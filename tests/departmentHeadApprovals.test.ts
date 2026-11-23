import assert from 'node:assert/strict';
import test from 'node:test';
import { acquireApprovalDecisionLock, countPendingApprovals, getReviewableApprovals } from '../src/utils/departmentHeadApprovals.ts';

test('counts only requests awaiting an approval decision', () => {
  assert.equal(
    countPendingApprovals([
      { status: 'Awaiting review' },
      { status: 'Finance validation' },
      { status: 'Pending Finance Approval' },
      { status: 'Approved' },
      { status: 'Returned' },
    ]),
    3,
  );
});

test('returns zero when no requests are awaiting approval', () => {
  assert.equal(countPendingApprovals([{ status: 'Approved' }, { status: 'Returned' }]), 0);
});

test('empty review queues stay empty and actions require backend review permission', () => {
  assert.deepEqual(getReviewableApprovals([]), []);
  assert.deepEqual(getReviewableApprovals([
    { id: 1, status: 'SUBMITTED', can_review: true },
    { id: 2, status: 'SUBMITTED', can_review: false },
    { id: 3, status: 'APPROVED', can_review: true },
  ]).map(({ id }) => id), [1]);
});

test('decision lock prevents duplicate submissions until released', () => {
  const lock = { current: false };
  assert.equal(acquireApprovalDecisionLock(lock), true);
  assert.equal(acquireApprovalDecisionLock(lock), false);
  lock.current = false;
  assert.equal(acquireApprovalDecisionLock(lock), true);
});
