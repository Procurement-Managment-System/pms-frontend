import { describe, expect, it } from 'vitest';
import type { RequisitionRecord, RequisitionTracking } from '../api/requisitions/requisitions.ts';
import { buildTrackerStages } from './requestProgressTracker.ts';

describe('returned request progress', () => {
  it('uses the recorded return stage instead of the last approved stage', () => {
    const request = { status: 'RETURNED_FOR_REVISION', current_level: null } as RequisitionRecord;
    const tracking = {
      current_level: null, returned_level: 2,
      latest_review: { level: 1, decision: 'approved' },
      reviews: [{ level: 1, decision: 'approved' }],
      approval_stages: [
        { id: 1, name: 'Department head', role: 'Department Head', order: 1, state: 'upcoming' },
        { id: 2, name: 'Budget Holder', role: 'Budget Holder', order: 2, state: 'upcoming' },
      ],
    } as RequisitionTracking;
    expect(buildTrackerStages({ request, tracking, route: null }).currentLabel).toBe('Returned at Budget Holder');
    tracking.returned_level = null;
    expect(buildTrackerStages({ request, tracking, route: null }).currentLabel).toBe('Returned for revision');
  });
});
