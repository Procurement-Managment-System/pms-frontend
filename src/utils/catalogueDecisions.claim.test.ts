import { expect, it } from 'vitest';
import { catalogueWorkItems } from './catalogueDecisions.ts';

const group = { id: 1, revision: 1, procurement_class: 'non_academic' as const, status: 'PENDING', line_ids: [5],
  approver: null, reason: '', reserved_amount: '0', fulfilment_request: null, can_correct: false,
  claimed_by: null, claimed_by_name: null };

it('asks an approver to claim before deciding, then lets the claimant decide', () => {
  const unclaimed = catalogueWorkItems({ revision: 1, review_tasks: [], higher_approvals: [],
    groups: [{ ...group, can_claim: true, can_decide: false }] });
  expect(unclaimed.map((item) => [item.kind, item.needsClaim])).toEqual([['group', true]]);
  const claimed = catalogueWorkItems({ revision: 1, review_tasks: [], higher_approvals: [],
    groups: [{ ...group, can_claim: false, can_decide: true, claimed_by: 2, claimed_by_name: 'Approver' }] });
  expect(claimed.map((item) => [item.kind, item.needsClaim])).toEqual([['group', false]]);
  // Claimed by another approver: nothing for this person to do.
  expect(catalogueWorkItems({ revision: 1, review_tasks: [], higher_approvals: [],
    groups: [{ ...group, can_claim: false, can_decide: false, claimed_by: 9, claimed_by_name: 'Other' }] })).toEqual([]);
});
