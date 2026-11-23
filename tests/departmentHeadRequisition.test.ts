import assert from 'node:assert/strict';
import test from 'node:test';
import {
  matchesRequestFilter,
  requestStatusLabel,
  requestStatusValue,
} from '../src/utils/departmentHeadRequisition.ts';
import type {
  RequisitionRecord,
  RequisitionTracking,
} from '../src/api/requisitions/requisitions.ts';

const record = {
  id: 42,
  title: 'Network equipment',
  status: 'DRAFT',
  status_display: 'Draft',
  is_emergency: false,
} as RequisitionRecord;

const returnedTracking = {
  id: record.id,
  needs_changes: true,
} as RequisitionTracking;

test('distinguishes returned drafts from ordinary drafts using tracking data', () => {
  assert.equal(requestStatusValue(record, returnedTracking), 'RETURNED');
  assert.equal(requestStatusLabel(record, returnedTracking), 'Returned for revision');
  assert.equal(matchesRequestFilter(record, 'Returned', returnedTracking), true);
  assert.equal(matchesRequestFilter(record, 'Drafts', returnedTracking), false);
  assert.equal(matchesRequestFilter(record, 'Submitted', returnedTracking), false);
});

test('filters emergency submissions into the emergency and submitted tabs', () => {
  const emergencySubmission = {
    ...record,
    status: 'SUBMITTED',
    status_display: 'Submitted',
    is_emergency: true,
  } as RequisitionRecord;

  assert.equal(requestStatusValue(emergencySubmission), 'SUBMITTED');
  assert.equal(requestStatusLabel(emergencySubmission), 'Pending approval');
  assert.equal(matchesRequestFilter(emergencySubmission, 'Emergency'), true);
  assert.equal(matchesRequestFilter(emergencySubmission, 'Submitted'), true);
  assert.equal(matchesRequestFilter(emergencySubmission, 'Drafts'), false);
});
