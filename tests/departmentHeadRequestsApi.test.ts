import assert from 'node:assert/strict';
import test from 'node:test';
import { ApiError, request } from '../src/api/client.ts';
import { requisitionsApi } from '../src/api/requisitions/requisitions.ts';

const originalFetch = globalThis.fetch;

test('department requests use the authenticated department identity and map the paginated Django list', async (context) => {
  const calls: { url: string; init?: RequestInit }[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, init });
    const payload = url.includes('/api/department/dashboard/')
      ? {
          department: { id: 17, name: 'Procurement', code: 'PROC' },
          total_requests: 1,
          requests_by_status: { SUBMITTED: 1 },
          requests: [], pending_approvals_count: 0, pending_approvals: [],
          budget: { department_id: 17, managed_by: 'budget_holder', status: 'awaiting_budget_holder', available: false, allocated: null, spent: null, remaining: null, reason: 'Not available' },
          recent_activity: [],
        }
      : {
          count: 1, next: null, previous: null,
          results: [{
            id: 91, requester: 12, title: 'Printer paper', department: 17,
            department_name: 'Procurement', request_type: 'goods', request_type_display: 'Goods',
            status: 'SUBMITTED', status_display: 'Submitted', is_emergency: false,
            emergency_justification: '', current_level: 2, current_level_name: 'Department Head',
            workflow_route: null, workflow_route_name: null,
            items: [{ id: 4, catalogue_item: 6, catalogue_item_name: 'A4 paper', quantity: 2, estimated_unit_cost: '15000.00' }],
            technical_specifications: '', submitted_at: '2026-11-01T08:00:00Z',
            created_at: '2026-11-01T08:00:00Z', updated_at: '2026-11-01T08:00:00Z',
          }],
        };
    return new Response(JSON.stringify(payload), { status: 200, headers: { 'content-type': 'application/json' } });
  }) as typeof fetch;
  context.after(() => { globalThis.fetch = originalFetch; });

  const result = await requisitionsApi.listDepartmentRequests(new AbortController().signal);

  assert.deepEqual(calls.map(({ url }) => new URL(url, 'http://localhost').pathname), [
    '/backend/api/department/dashboard/',
    '/backend/api/requisitions/',
  ]);
  assert.equal(new URL(calls[1]!.url, 'http://localhost').searchParams.get('department'), '17');
  assert.equal(new URL(calls[1]!.url, 'http://localhost').searchParams.get('page_size'), '100');
  assert.ok(calls.every(({ init }) => init?.credentials === 'include'));
  assert.equal(result[0]?.id, 91);
  assert.equal(result[0]?.department_name, 'Procurement');
  assert.equal(result[0]?.items[0]?.unit_price, '15000.00');
  assert.equal(result[0]?.status, 'SUBMITTED');
});

test('department request errors distinguish authentication, permission, and network failures', async (context) => {
  globalThis.fetch = (async () => new Response(JSON.stringify({ detail: 'Authentication credentials were not provided.' }), {
    status: 403, headers: { 'content-type': 'application/json' },
  })) as typeof fetch;
  await assert.rejects(request('/api/department/dashboard/'), (error: unknown) => {
    assert.ok(error instanceof ApiError);
    assert.equal(error.status, 403);
    assert.equal(error.message, 'Authentication credentials were not provided.');
    return true;
  });

  globalThis.fetch = (async () => new Response(JSON.stringify({ detail: 'You may only view your own department.' }), {
    status: 403, headers: { 'content-type': 'application/json' },
  })) as typeof fetch;
  await assert.rejects(request('/api/requisitions/'), (error: unknown) => {
    assert.ok(error instanceof ApiError);
    assert.equal(error.status, 403);
    assert.equal(error.message, 'You may only view your own department.');
    return true;
  });

  globalThis.fetch = (async () => { throw new TypeError('Failed to fetch'); }) as typeof fetch;
  await assert.rejects(request('/api/requisitions/'), (error: unknown) => {
    assert.ok(error instanceof ApiError);
    assert.match(error.message, /check your connection and try again/i);
    assert.doesNotMatch(error.message, /CORS|backend|endpoint/i);
    return true;
  });
  context.after(() => { globalThis.fetch = originalFetch; });
});

