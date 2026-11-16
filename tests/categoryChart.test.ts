import assert from 'node:assert/strict';
import test from 'node:test';
import { summarizeCategoryChart } from '../src/utils/categoryChart.ts';

test('a large unused catalogue produces an empty activity chart', () => {
  assert.deepEqual(summarizeCategoryChart(Array.from({ length: 2000 }, (_, index) => ({
    name: `Category ${index}`, quantity: 0,
  }))), []);
});

test('chart keeps the leading categories and all remaining quantities in Other', () => {
  const source = Array.from({ length: 20 }, (_, index) => ({ name: `Category ${index}`, quantity: index }));
  const chart = summarizeCategoryChart(source);
  assert.equal(chart.length, 5);
  assert.equal(chart[0].quantity, 19);
  assert.equal(chart[4].name, 'Other categories');
  assert.equal(chart.reduce((sum, row) => sum + row.quantity, 0), 190);
  assert.equal(source[0].quantity, 0);
});

test('small charts retain each positive category without a redundant Other slice', () => {
  assert.deepEqual(summarizeCategoryChart([
    { name: 'Unused', quantity: 0 }, { name: 'Office', quantity: 2 },
    { name: 'Kitchen', quantity: 4 },
  ]), [{ name: 'Kitchen', quantity: 4 }, { name: 'Office', quantity: 2 }]);
});
