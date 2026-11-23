import assert from 'node:assert/strict';
import test from 'node:test';
import { activityApi, financeAuditApi } from '../src/api/activity.ts';

const originalFetch = globalThis.fetch;
const originalWindow = globalThis.window;

function json(payload: unknown) {
  return new Response(JSON.stringify(payload), { status: 200, headers: { 'content-type': 'application/json' } });
}

test('audit API forwards supported filters and retrieves every paginated result for export', async (context) => {
  const calls: string[] = [];
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { location: { origin: 'http://localhost' } } });
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    calls.push(url);
    if (url.includes('page=1')) return json({ count: 3, next: 'http://localhost/api/audit-logs/?page=2&page_size=2&module=requisitions&actor=7', previous: null, results: [{ id: 1 }, { id: 2 }] });
    return json({ count: 3, next: null, previous: 'http://localhost/api/audit-logs/?page=1', results: [{ id: 3 }] });
  }) as typeof fetch;
  context.after(() => {
    globalThis.fetch = originalFetch;
    Object.defineProperty(globalThis, 'window', { configurable: true, value: originalWindow });
  });

  const records = await activityApi.auditLogsAll({ module: 'requisitions', actor: '7', date_from: '2026-01-01', date_to: '2026-01-31', object_id: '123' });
  assert.equal(records.length, 3);
  assert.match(calls[0] ?? '', /module=requisitions/);
  assert.match(calls[0] ?? '', /actor=7/);
  assert.match(calls[0] ?? '', /date_from=2026-01-01/);
  assert.match(calls[0] ?? '', /object_id=123/);
  assert.ok(calls[1]?.includes('page=2'));
});

test('audit API preserves authorization failures for the page to display', async (context) => {
  globalThis.fetch = (async () => new Response(JSON.stringify({ detail: 'Authentication credentials were not provided.' }), { status: 403, headers: { 'content-type': 'application/json' } })) as typeof fetch;
  context.after(() => { globalThis.fetch = originalFetch; });
  await assert.rejects(activityApi.auditLogs({ page: 1 }), { status: 403, message: 'Authentication credentials were not provided.' });
});


test('Finance audit uses scoped list and detail and sends Kampala date and reference filters', async (context) => {
  const calls: URL[] = [];
  globalThis.fetch = (async (input) => {
    const url = new URL(String(input), 'https://example.test');
    calls.push(url);
    if (url.pathname.endsWith('/7/')) return json({ id: 7, requisition: { reference: 'REQ-0020' } });
    const page = Number(url.searchParams.get('page'));
    return json({ count: 2, next: page === 1 ? '?page=2' : null, results: [{ id: page }] });
  }) as typeof fetch;
  context.after(() => { globalThis.fetch = originalFetch; });
  const records = await financeAuditApi.all({
    actor: '8', action: 'approve', module: 'Finance', requisition_reference: 'REQ-0020',
    date_from: '2026-11-22', date_to: '2026-11-23',
  });
  assert.deepEqual(records.map(record => record.id), [1, 2]);
  assert.equal((await financeAuditApi.detail(7)).requisition?.reference, 'REQ-0020');
  assert.deepEqual(calls.map(url => url.pathname), [
    '/backend/api/finance/audit-logs/', '/backend/api/finance/audit-logs/', '/backend/api/finance/audit-logs/7/',
  ]);
  for (const url of calls.slice(0, 2)) {
    assert.equal(url.searchParams.get('requisition_reference'), 'REQ-0020');
    assert.equal(url.searchParams.get('date_from'), '2026-11-22');
    assert.equal(url.searchParams.get('date_to'), '2026-11-23');
    assert.equal(url.searchParams.get('actor'), '8');
    assert.equal(url.searchParams.get('action'), 'approve');
    assert.equal(url.searchParams.get('module'), 'Finance');
    assert.equal(url.searchParams.has('page_size'), false);
  }
});
