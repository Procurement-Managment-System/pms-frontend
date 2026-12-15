import assert from 'node:assert/strict';
import test from 'node:test';
import { ApiError, request } from '../src/api/client.ts';
import { getReviewerDashboard } from '../src/api/reviewerDashboardApi.ts';

const originalFetch = globalThis.fetch;

test('Reviewer dashboard uses assigned-scope API data without department or budget fields', async (context) => {
  const calls: { url: string; init?: RequestInit }[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, init });
    const payload = {
      department: null,
      total_requests: 1,
      requests_by_status: { SUBMITTED: 1 },
      requests: [{ id: 91, title: 'Printer paper', status: 'SUBMITTED', requester_id: 12, current_level_id: 2, created_at: '2026-11-01T08:00:00Z' }],
      pending_approvals_count: 1,
      pending_approvals: [{ id: 91, title: 'Printer paper', status: 'SUBMITTED', requester_id: 12, current_level_id: 2, created_at: '2026-11-01T08:00:00Z' }],
      recent_activity: [],
    };
    return new Response(JSON.stringify(payload), { status: 200, headers: { 'content-type': 'application/json' } });
  }) as typeof fetch;
  context.after(() => { globalThis.fetch = originalFetch; });

  const result = await getReviewerDashboard(10, new AbortController().signal);

  assert.deepEqual(calls.map(({ url }) => new URL(url, 'http://localhost').pathname), ['/backend/api/reviewer/dashboard/']);
  assert.equal(new URL(calls[0]!.url, 'http://localhost').searchParams.get('limit'), '10');
  assert.ok(calls.every(({ init }) => init?.credentials === 'include'));
  assert.equal(result.department, null);
  assert.equal(result.pending_approvals[0]?.id, 91);
  assert.equal('budget' in result, false);
});

test('Reviewer dashboard errors distinguish authentication, permission, and network failures', async (context) => {
  globalThis.fetch = (async () => new Response(JSON.stringify({ detail: 'Authentication credentials were not provided.' }), {
    status: 403, headers: { 'content-type': 'application/json' },
  })) as typeof fetch;
  await assert.rejects(request('/api/reviewer/dashboard/'), (error: unknown) => {
    assert.ok(error instanceof ApiError);
    assert.equal(error.status, 403);
    assert.equal(error.message, 'Authentication credentials were not provided.');
    return true;
  });

  globalThis.fetch = (async () => new Response(JSON.stringify({ detail: 'You may only view requests in your assigned scope.' }), {
    status: 403, headers: { 'content-type': 'application/json' },
  })) as typeof fetch;
  await assert.rejects(request('/api/requisitions/review/'), (error: unknown) => {
    assert.ok(error instanceof ApiError);
    assert.equal(error.status, 403);
    assert.equal(error.message, 'You may only view requests in your assigned scope.');
    return true;
  });

  globalThis.fetch = (async () => { throw new TypeError('Failed to fetch'); }) as typeof fetch;
  await assert.rejects(request('/api/requisitions/review/'), (error: unknown) => {
    assert.ok(error instanceof ApiError);
    assert.match(error.message, /check your connection and try again/i);
    assert.doesNotMatch(error.message, /CORS|backend|endpoint/i);
    return true;
  });
  context.after(() => { globalThis.fetch = originalFetch; });
});

