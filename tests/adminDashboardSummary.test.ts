import assert from 'node:assert/strict';
import test from 'node:test';
import { adminDashboardSummary } from '../src/utils/adminDashboardSummary.ts';
import type { AdminWorkspace } from '../src/api/settings/systemSettings.ts';

test('admin summaries count organisation records and review states independently of activity', () => {
  const data = {
    schools: [{ departments: [{}, {}] }, { departments: [{}] }],
    records: { 'Cost centres': [{}, {}, {}], 'Budget lines': [{}] },
    changes: [{ status: 'Draft' }, { status: 'Approved' }, { status: 'Approved' }, { status: 'Pending review' }],
  } as Pick<AdminWorkspace, 'schools' | 'records' | 'changes'>;
  const result = adminDashboardSummary(data);
  assert.deepEqual(result.organisation.map(({ value }) => value), [2, 3, 3, 0, 1, 0]);
  assert.deepEqual(result.reviews.map(({ value }) => value), [1, 1, 2, 0]);
  assert.equal(result.reviews.reduce((total, item) => total + item.value, 0), data.changes.length);
});

test('empty live configuration produces zero counts rather than sample data', () => {
  const result = adminDashboardSummary({ schools: [], records: {}, changes: [] });
  assert.ok([...result.organisation, ...result.reviews].every(({ value }) => value === 0));
});
