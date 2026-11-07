import assert from 'node:assert/strict';
import test from 'node:test';
import { buildActivityTimeline } from '../src/utils/activityTimeline.ts';

test('daily points use actual activity dates and include both filter endpoints', () => {
  const buckets = buildActivityTimeline([
    { label: '', date: '2026-10-08', value: 2 },
    { label: '', date: '2026-10-23', value: 4 },
    { label: '', date: '2026-11-06T23:59:59Z', value: 3 },
    { label: '', date: '2026-10-07', value: 99 },
    { label: '', date: '2026-11-07', value: 99 },
  ], '2026-10-08', '2026-11-06');
  assert.equal(buckets.length, 30);
  assert.equal(buckets[0]!.label, '8 Oct');
  assert.equal(buckets.at(-1)!.label, '6 Nov');
  assert.deepEqual(buckets.filter((point) => point.value), [
    { label: '8 Oct', tooltipLabel: '8 Oct', value: 2 },
    { label: '23 Oct', tooltipLabel: '23 Oct', value: 4 },
    { label: '6 Nov', tooltipLabel: '6 Nov', value: 3 },
  ]);
});

test('records add up on their actual day without including another date', () => {
  const buckets = buildActivityTimeline([
    { label: '', date: '2026-10-06T00:00:00Z', value: 2 },
    { label: '', date: '2026-10-06T23:59:59Z', value: 3 },
    { label: '', date: '2026-10-07', value: 4 },
  ], '2026-10-01', '2026-10-31');
  assert.equal(buckets[5]!.tooltipLabel, '6 Oct');
  assert.equal(buckets[5]!.value, 5);
  assert.equal(buckets[6]!.value, 4);
});

test('long ranges aggregate every month across years with month-only labels', () => {
  const buckets = buildActivityTimeline([
    { label: '', date: '2025-12-01', value: 2 },
    { label: '', date: '2025-12-31', value: 3 },
    { label: '', date: '2026-01-01', value: 7 },
  ], '2025-10-01', '2026-03-30');
  assert.deepEqual(buckets.map((point) => point.label), ['Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar']);
  assert.deepEqual(buckets.map((point) => point.value), [0, 0, 5, 7, 0, 0]);
  assert.ok(buckets.every((point) => point.tooltipLabel === point.label && !/\d/.test(point.label)));
});

test('monthly totals exclude records outside partial starting and ending months', () => {
  const buckets = buildActivityTimeline([
    { label: '', date: '2026-06-13', value: 99 },
    { label: '', date: '2026-06-14', value: 2 },
    { label: '', date: '2026-11-06', value: 3 },
    { label: '', date: '2026-11-07', value: 99 },
  ], '2026-06-14', '2026-11-06');
  assert.equal(buckets[0]!.label, 'Jun');
  assert.equal(buckets.at(-1)!.label, 'Nov');
  assert.equal(buckets.reduce((sum, point) => sum + point.value, 0), 5);
});

test('single-day ranges show one date and invalid ranges show none', () => {
  assert.deepEqual(buildActivityTimeline([], '2026-11-06', '2026-11-06'), [
    { label: '6 Nov', tooltipLabel: '6 Nov', value: 0 },
  ]);
  assert.deepEqual(buildActivityTimeline([], '2026-03-01', '2026-02-28'), []);
  assert.deepEqual(buildActivityTimeline([], '', ''), []);
});
