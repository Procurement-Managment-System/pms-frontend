import assert from 'node:assert/strict';
import test from 'node:test';
import { buildActivityTimeline } from '../src/features/admin-dashboard/components/activityTimeline.ts';

test('timeline includes only selected months and ignores actions outside the exact date range', () => {
  const buckets = buildActivityTimeline(
    [
      { label: '01 Sep', date: '2026-09-01', value: 9 },
      { label: '20 Sep', date: '2026-09-20', value: 3 },
      { label: '05 Oct', date: '2026-10-05', value: 4 },
      { label: '20 Oct', date: '2026-10-20', value: 10 },
    ],
    '2026-09-14',
    '2026-10-14',
  );
  assert.deepEqual(
    buckets.map(({ label, value }) => ({ label, value })),
    [
      { label: 'Sept', value: 3 },
      { label: 'Oct', value: 4 },
    ],
  );
});
test('cross-year timelines keep December and January in their actual years', () => {
  const buckets = buildActivityTimeline(
    [
      { label: '20 Dec', value: 2 },
      { label: '05 Jan', value: 7 },
    ],
    '2025-12-15',
    '2026-01-10',
  );
  assert.deepEqual(
    buckets.map((bucket) => bucket.value),
    [2, 7],
  );
  assert.equal(buckets[0].tooltipLabel, 'December 2025');
  assert.equal(buckets[1].tooltipLabel, 'January 2026');
});
test('empty ranges preserve the selected month while invalid ranges have no buckets', () => {
  assert.equal(buildActivityTimeline([], '2026-02-01', '2026-02-28').length, 1);
  assert.deepEqual(buildActivityTimeline([], '2026-03-01', '2026-02-28'), []);
});
