import assert from 'node:assert/strict';
import test from 'node:test';
import { buildActivityTimeline } from '../src/utils/activityTimeline.ts';
test('six intervals include both boundary dates and exclude actions outside the range', () => {
  const buckets = buildActivityTimeline(
    [
      { label: '', date: '2026-10-01', value: 2 },
      { label: '', date: '2026-10-30T23:59:59Z', value: 3 },
      { label: '', date: '2026-09-30', value: 99 },
      { label: '', date: '2026-10-31', value: 99 },
    ],
    '2026-10-01',
    '2026-10-30',
  );
  assert.equal(buckets.length, 6);
  assert.deepEqual(
    buckets.map((b) => b.value),
    [2, 0, 0, 0, 0, 3],
  );
});
test('six month ranges preserve monthly grouping across years', () => {
  const buckets = buildActivityTimeline(
    [
      { label: '', date: '2025-12-31', value: 2 },
      { label: '', date: '2026-01-01', value: 7 },
    ],
    '2025-10-01',
    '2026-03-30',
  );
  assert.equal(buckets.length, 6);
  assert.deepEqual(
    buckets.map((b) => b.value),
    [0, 0, 2, 7, 0, 0],
  );
  assert.match(buckets[2]!.label, /25/);
  assert.match(buckets[3]!.label, /26/);
});
test('empty and single-day ranges retain six points, invalid ranges have none', () => {
  assert.equal(buildActivityTimeline([], '2026-02-01', '2026-02-28').length, 6);
  assert.equal(buildActivityTimeline([], '2026-02-01', '2026-02-01').length, 6);
  assert.deepEqual(buildActivityTimeline([], '2026-03-01', '2026-02-28'), []);
});

test('multi-day tooltips use readable date ranges and keep whole days together', () => {
  const buckets = buildActivityTimeline([
    { label: '', date: '2026-10-06T00:00:00Z', value: 2 },
    { label: '', date: '2026-10-06T23:59:59Z', value: 3 },
  ], '2026-10-01', '2026-10-31');
  assert.equal(buckets[1]!.tooltipLabel, '6 Oct 2026 – 10 Oct 2026');
  assert.equal(buckets[1]!.value, 5);
  assert.ok(buckets.every((bucket) => !bucket.tooltipLabel.includes('?') && !bucket.tooltipLabel.includes('00:00')));
});

test('short-range tooltips retain the times needed to distinguish intervals', () => {
  const buckets = buildActivityTimeline([], '2026-10-01', '2026-10-01');
  assert.match(buckets[0]!.tooltipLabel, /00:00 – .*03:59/);
});
