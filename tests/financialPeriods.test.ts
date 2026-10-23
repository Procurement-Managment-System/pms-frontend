import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildFinancialPeriodQuery,
  mapFinancialPeriod,
} from '../src/api/settings/systemSettings.ts';

test('maps financial period API fields to the frontend shape', () => {
  assert.deepEqual(mapFinancialPeriod({
    id: 42,
    name: 'Term 1, 2026',
    code: 'FY26-T1',
    kind: 'budget_period',
    parent: 7,
    start_date: '2026-01-01',
    end_date: '2026-04-30',
    is_closed: false,
    status: 'active',
    term_count: null,
  }), {
    id: '42',
    name: 'Term 1, 2026',
    code: 'FY26-T1',
    kind: 'budget_period',
    parentId: '7',
    startDate: '2026-01-01',
    endDate: '2026-04-30',
    isClosed: false,
    status: 'active',
    termCount: null,
  });
});

test('builds page and supplied financial period filters', () => {
  const params = new URLSearchParams(buildFinancialPeriodQuery({
    page: 3,
    search: ' FY26 ',
    year: '2026',
    status: 'active',
    kind: 'budget_period',
  }));
  assert.deepEqual([...params.entries()], [
    ['page', '3'],
    ['search', 'FY26'],
    ['year', '2026'],
    ['status', 'active'],
    ['kind', 'budget_period'],
  ]);
});

test('omits empty financial period filters and defaults to page one', () => {
  const params = new URLSearchParams(buildFinancialPeriodQuery({ search: '  ', status: '' }));
  assert.deepEqual([...params.entries()], [['page', '1']]);
});
