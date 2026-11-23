import assert from 'node:assert/strict';
import test from 'node:test';
import { catalogueCategories } from '../src/utils/catalogueCategories.ts';

test('shared catalogue item is visible in each linked category without duplicating its identity', () => {
  const item = { id: 7, category: 'Office', categories: ['Office', 'Classroom', 'Office'] };
  assert.deepEqual(catalogueCategories(item), ['Office', 'Classroom']);
  for (const category of ['Office', 'Classroom']) {
    assert.deepEqual(
      [item]
        .filter((entry) => catalogueCategories(entry).includes(category))
        .map((entry) => entry.id),
      [7],
    );
  }
});

test('legacy items retain their category and explicitly empty links stay empty', () => {
  assert.deepEqual(catalogueCategories({ category: 'Office' }), ['Office']);
  assert.deepEqual(catalogueCategories({ category: 'Inactive category', categories: [] }), []);
});
