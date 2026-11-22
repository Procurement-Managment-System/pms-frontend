import assert from 'node:assert/strict';
import test from 'node:test';
import { stockShortageMessage, storesStockApi } from '../src/api/stores/stock.ts';

test('stock issue errors say how many units are available', () => {
  assert.equal(stockShortageMessage({ insufficient_stock: [{ stock_item: 14, requested: 9, available: 2 }] }),
    'Only 2 units are available for stock item 14; 9 requested.');
  assert.equal(stockShortageMessage({ detail: 'Other error' }), '');
});

test('stock client filters stock and writes through the scoped contracts', async (context) => {
  const original = globalThis.fetch;
  const calls: { path: string; method: string; body: unknown; query: URLSearchParams }[] = [];
  globalThis.fetch = async (input, options) => {
    const url = new URL(String(input), 'https://example.test');
    if (url.pathname.endsWith('/auth/session/')) return Response.json({ csrfToken: 'test' });
    calls.push({ path: url.pathname.slice('/backend'.length), method: options?.method ?? 'GET', body: options?.body, query: url.searchParams });
    return Response.json([]);
  };
  context.after(() => { globalThis.fetch = original; });
  await storesStockApi.items('Exercise book', true);
  await storesStockApi.item(2);
  await storesStockApi.reorder(2, null);
  await storesStockApi.movements(2);
  await storesStockApi.issues();
  await storesStockApi.issue(3);
  const issue = { department: 4, notes: 'Supplies', lines: [{ stock_item: 2, quantity: 3 }] };
  await storesStockApi.recordIssue(issue);
  const adjustment = { item_name: 'Exercise book', unit: 'Box', quantity_delta: 4, unit_cost: '1000.00', reason: 'Opening stock' };
  await storesStockApi.adjust(adjustment);
  await storesStockApi.departments();
  assert.deepEqual(calls.map(call => call.method + ' ' + call.path), [
    'GET /api/stores/stock/', 'GET /api/stores/stock/2/', 'PATCH /api/stores/stock/2/',
    'GET /api/stores/stock/2/movements/', 'GET /api/stores/issues/', 'GET /api/stores/issues/3/',
    'POST /api/stores/issues/', 'POST /api/stores/stock/adjustments/', 'GET /api/departments/',
  ]);
  assert.equal(calls[0]?.query.get('q'), 'Exercise book');
  assert.equal(calls[0]?.query.get('low_stock'), 'true');
  assert.deepEqual(JSON.parse(String(calls[2]?.body)), { reorder_level: null });
  assert.deepEqual(JSON.parse(String(calls[6]?.body)), issue);
  assert.deepEqual(JSON.parse(String(calls[7]?.body)), adjustment);
});
