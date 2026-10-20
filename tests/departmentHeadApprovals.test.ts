import assert from 'node:assert/strict';
import test from 'node:test';
import { countPendingApprovals } from '../src/utils/departmentHeadApprovals.ts';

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
