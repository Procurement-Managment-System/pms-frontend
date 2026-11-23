import assert from 'node:assert/strict';
import test from 'node:test';
import { buildTrackerStages, buildRequestProgress, requestProgressNotice } from '../src/utils/requestProgressTracker.ts';
import type {
  RequisitionRecord,
  RequisitionTracking,
  RequisitionApprovalStage,
  WorkflowRoute,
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
test('does not invent a stage when neither a route nor a current level is available', () => {
  const result = buildRequestProgress({ request: { ...request, current_level: null, current_level_name: null }, route: null, tracking: null });
  assert.deepEqual(result.stages.map((item) => item.name), ['Requisition']);
  assert.equal(result.currentLabel, 'Approval route details unavailable');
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

test('progress shows only the recorded approval stages', () => {
  const result = buildRequestProgress({ request, route: null, tracking: tracking([stage(1, 'Department', 'current')]) });
  assert.deepEqual(result.stages.map((item) => item.name), ['Requisition', 'Department']);
  assert.match(result.currentLabel, /Department/);
});

test('approval completion does not add unconfigured operational stages', () => {
  const result = buildRequestProgress({ request: { ...request, status: 'APPROVED' }, route: null, tracking: tracking([stage(1, 'Department', 'completed')]) });
  assert.deepEqual(result.stages.map((item) => item.name), ['Requisition', 'Department']);
  assert.equal(result.currentLabel, 'Approval complete');
});

test('actual acceptance changes the summary without inventing route stages', () => {
  const result = buildRequestProgress({ request: { ...request, status: 'VERIFIED' }, route: null, tracking: { ...tracking([stage(1, 'Department', 'completed')]), fulfilment: { sourcing_started: true, order_issued_at: '2026-11-17T10:00:00Z', delivered_at: '2026-11-17T11:00:00Z', verified_at: '2026-11-17T12:00:00Z' } } });
  assert.equal(result.stages.at(-1)?.status, 'completed');
  assert.equal(result.currentLabel, 'Request completed');
});

test('different configured routes produce different progress stages in route order', () => {
  const first = buildRequestProgress({ request, route: null, tracking: tracking([stage(1, 'Head', 'completed'), stage(2, 'Finance', 'current')]) });
  const second = buildRequestProgress({ request, route: null, tracking: tracking([stage(1, 'Head', 'completed'), stage(2, 'Board', 'current'), stage(3, 'CFO', 'upcoming')]) });
  assert.deepEqual(first.stages.map((item) => item.name), ['Requisition', 'Head', 'Finance']);
  assert.deepEqual(second.stages.map((item) => item.name), ['Requisition', 'Head', 'Board', 'CFO']);
});

test('uses the stage name the administrator configured for the route', () => {
  const route = { stages: [{ approval_level: 2, name: 'School finance review', order: 1 }] } as WorkflowRoute;
  const result = buildRequestProgress({ request, route, tracking: tracking([stage(2, 'Finance level', 'current')]) });
  assert.equal(result.stages[1].name, 'School finance review');
  assert.equal(result.currentLabel, 'Currently in School finance review');
});

test('notice follows the current stage and uses the actual return or rejection reason', () => {
  const stages = [ { name: 'Finance', status: 'in_progress' as const } ];
  assert.match(requestProgressNotice('SUBMITTED', stages).text, /Finance review/);
  assert.equal(requestProgressNotice('RETURNED_FOR_REVISION', stages, 'Please correct the quantity.').text, 'Please correct the quantity.');
  assert.equal(requestProgressNotice('REJECTED', stages, 'The item is not needed.').text, 'The item is not needed.');
  assert.match(requestProgressNotice('VERIFIED', stages).title, /complete/);
  assert.doesNotMatch(requestProgressNotice('SUBMITTED', stages, 'Old return reason').text, /Old return/);
});
