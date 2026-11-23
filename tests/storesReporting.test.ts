import assert from 'node:assert/strict';
import test from 'node:test';
import { storesReportingApi } from '../src/api/stores/reporting.ts';

test('Sage list, receipt retry, manual sync and consumption use Stores APIs', async (context) => {
  const original = globalThis.fetch;
  const calls: { url: URL; method: string; body: unknown }[] = [];
  globalThis.fetch = async (input, options) => {
    const url = new URL(String(input), 'https://example.test');
    if (url.pathname.endsWith('/auth/session/')) return Response.json({ csrfToken: 'test' });
    calls.push({ url, method: options?.method ?? 'GET', body: options?.body });
    return Response.json(url.pathname.endsWith('/sage-sync/') ? { count: 1, results: [], next: null } : {});
  };
  context.after(() => { globalThis.fetch = original; });
  await storesReportingApi.sageQueue();
  assert.equal((await storesReportingApi.sageCount('PENDING')).count, 1);
  await storesReportingApi.sageDetail(8);
  await storesReportingApi.retrySage(19);
  await storesReportingApi.markSynced(8, 'SAGE-4', 'Manual');
  await storesReportingApi.consumption({ date_from: '2026-11-01', date_to: '2026-11-22', department: '2', stock_item: '7' });
  assert.deepEqual(calls.map(call => call.method + ' ' + call.url.pathname), [
    'GET /backend/api/stores/sage-sync/', 'GET /backend/api/stores/sage-sync/',
    'GET /backend/api/stores/sage-sync/8/', 'POST /backend/api/stores/receipts/19/sage/retry/',
    'POST /backend/api/stores/sage-sync/8/mark-synced/', 'GET /backend/api/stores/reports/consumption/',
  ]);
  assert.equal(calls[1]?.url.searchParams.get('status'), 'PENDING');
  assert.deepEqual(JSON.parse(String(calls[4]?.body)), { external_reference: 'SAGE-4', note: 'Manual' });
  assert.equal(calls[5]?.url.searchParams.get('stock_item'), '7');
  assert.equal(calls[5]?.url.searchParams.get('date_to'), '2026-11-22');
});

test('Sage export uses a private blob and the selected status and format', async (context) => {
  const original = globalThis.fetch;
  const previousDocument = Object.getOwnPropertyDescriptor(globalThis, 'document');
  let downloaded = '';
  const link = { download: '', click() { downloaded = this.download; } };
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { createElement: () => link } });
  context.after(() => {
    globalThis.fetch = original;
    if (previousDocument) Object.defineProperty(globalThis, 'document', previousDocument);
    else Reflect.deleteProperty(globalThis, 'document');
  });
  globalThis.fetch = async (input, init) => {
    const url = new URL(String(input), 'https://example.test');
    assert.equal(url.pathname, '/backend/api/stores/sage-sync/export/');
    assert.equal(url.searchParams.get('status'), 'FAILED');
    assert.equal(url.searchParams.get('format'), 'csv');
    assert.equal(init?.credentials, 'include');
    return new Response('receipt,amount');
  };
  await storesReportingApi.exportSage('csv', 'FAILED');
  assert.equal(downloaded, 'sage-failed.csv');
});
