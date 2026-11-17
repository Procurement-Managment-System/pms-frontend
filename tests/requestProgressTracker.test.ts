import assert from 'node:assert/strict';
import test from 'node:test';
import { buildTrackerStages } from '../src/utils/requestProgressTracker.ts';
import type {
  RequisitionRecord,
  RequisitionTracking,
  RequisitionApprovalStage,
} from '../src/api/requisitions/requisitions.ts';

const request = {
  status: 'SUBMITTED',
  submitted_at: '2026-11-17T09:00:00Z',
  current_level: 2,
  current_level_name: 'Finance',
} as RequisitionRecord;
function stage(
  id: number,
  name: string,
  state: RequisitionApprovalStage['state'],
  is_parallel = false,
): RequisitionApprovalStage {
  return {
    id,
    name,
    order: id,
    role: name,
    state,
    is_parallel,
    approver: null,
    approver_id: null,
    acted_at: null,
    comment: '',
  };
}
function tracking(stages: RequisitionApprovalStage[]) {
  return { approval_stages: stages, current_level: 2 } as RequisitionTracking;
}
test('all assigned stages remain visible with completed, current and awaiting states', () => {
  const result = buildTrackerStages({
    request,
    route: null,
    tracking: tracking([
      stage(1, 'Department Head', 'completed'),
      stage(2, 'Finance', 'current'),
      stage(3, 'Procurement', 'upcoming'),
    ]),
  });
  assert.deepEqual(
    result.stages.map(({ status }) => status),
    ['completed', 'completed', 'in_progress', 'pending'],
  );
  assert.equal(result.stages.at(-1)?.name, 'Procurement');
  assert.match(result.currentLabel, /Finance/);
});
test('both parallel branches stay in progress until their actual decisions are recorded', () => {
  const result = buildTrackerStages({
    request,
    route: null,
    tracking: tracking([
      stage(1, 'Department Head', 'completed'),
      stage(2, 'Finance', 'current', true),
      stage(3, 'Budget Holder', 'current', true),
      stage(4, 'Procurement', 'upcoming'),
    ]),
  });
  assert.equal(result.stages.filter(({ status }) => status === 'in_progress').length, 2);
  assert.match(result.currentLabel, /Finance and Budget Holder/);
  assert.equal(result.stages.at(-1)?.status, 'pending');
});
test('a missing route never makes submission alone look like the completed process', () => {
  const result = buildTrackerStages({ request, route: null, tracking: null });
  assert.equal(result.stages.length, 2);
  assert.equal(result.stages[1].status, 'in_progress');
  assert.notEqual(result.tone, 'good');
});
test('returned requests keep later stages awaiting instead of dropping them', () => {
  const result = buildTrackerStages({
    request: { ...request, status: 'RETURNED_FOR_REVISION' },
    route: null,
    tracking: tracking([
      stage(1, 'Department Head', 'completed'),
      stage(2, 'Finance', 'upcoming'),
      stage(3, 'Procurement', 'upcoming'),
    ]),
  });
  assert.equal(result.stages[2].status, 'returned');
  assert.equal(result.stages[3].status, 'pending');
});
test('approval limits show later stages as not required rather than falsely completed', () => {
  const result = buildTrackerStages({
    request: { ...request, status: 'APPROVED' },
    route: null,
    tracking: tracking([
      stage(1, 'Department Head', 'completed'),
      stage(2, 'Finance', 'completed'),
      stage(3, 'Procurement', 'not_required'),
    ]),
  });
  assert.equal(result.stages[3].status, 'not_required');
  assert.equal(result.currentLabel, 'Approval complete');
});
