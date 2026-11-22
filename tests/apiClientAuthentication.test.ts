import assert from 'node:assert/strict';
import test from 'node:test';
import { ApiError, request, requestWithoutAuth, resolveApiIdentity } from '../src/api/client.ts';
import { loadFinanceBudgetDashboard } from '../src/api/budgets/financeDashboard.ts';
import { BudgetService } from '../src/api/budgets/BudgetService.ts';
import { getDepartmentDashboard } from '../src/api/department/departmentDashboardApi.ts';
import { reportsApi } from '../src/api/reports/reports.ts';
import { requisitionsApi } from '../src/api/requisitions/requisitions.ts';

const originalFetch = globalThis.fetch;

function json(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

test('preview mode without a backend user keeps the signed-in session; selected IDs use isolated preview auth', () => {
  assert.deepEqual(resolveApiIdentity(true, ''), { previewUserId: '', skipAuth: false });
  assert.deepEqual(resolveApiIdentity(true, '  42 '), { previewUserId: '42', skipAuth: true });
  assert.deepEqual(resolveApiIdentity(false, '42'), { previewUserId: '', skipAuth: false });
  assert.deepEqual(resolveApiIdentity(true, '', true), { previewUserId: '', skipAuth: true });
});

test('disabled preview ignores a stored identity and keeps Django session credentials', async (context) => {
  const originalWindow = globalThis.window;
  const calls: { url: string; init?: RequestInit }[] = [];
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: { sessionStorage: { getItem: () => '42' } },
  });
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({ url: String(input), init });
    return json({ ok: true });
  }) as typeof fetch;
  context.after(() => {
    globalThis.fetch = originalFetch;
    if (originalWindow === undefined) delete (globalThis as { window?: Window }).window;
    else Object.defineProperty(globalThis, 'window', { configurable: true, value: originalWindow });
  });

  await request('/api/department/dashboard/?limit=10', {
    headers: { 'X-PMS-Preview-User': '42' },
  });

  assert.equal(calls[0]?.init?.credentials, 'include');
  assert.equal(new Headers(calls[0]?.init?.headers).has('X-PMS-Preview-User'), false);
});

test('shared API client includes session cookies by default and keeps explicit anonymous calls anonymous', async (context) => {
  const calls: { url: string; init?: RequestInit }[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({ url: String(input), init });
    if (String(input).includes('/auth/session/')) return json({ csrfToken: 'csrf-test' });
    return json({ ok: true });
  }) as typeof fetch;
  context.after(() => { globalThis.fetch = originalFetch; });

  await request('/api/finance/budget-dashboard/');
  await request('/api/requisitions/21/approve/', { method: 'POST', body: '{}' });
  await requestWithoutAuth('/api/reports/types/');

  assert.ok(calls.filter(({ url }) => !url.includes('/auth/session/')).slice(0, 2)
    .every(({ init }) => init?.credentials === 'include'));
  assert.equal(calls.find(({ url }) => url.includes('/auth/session/'))?.init?.credentials, 'include');
  assert.equal(new Headers(calls.find(({ url }) => url.includes('/approve/'))?.init?.headers).get('X-CSRFToken'), 'csrf-test');
  assert.equal(calls.at(-1)?.init?.credentials, 'omit');
  assert.equal(calls[0]?.url, '/backend/api/finance/budget-dashboard/');
  assert.equal(new Headers(calls[0]?.init?.headers).has('Authorization'), false);
});

test('failing service requests use the existing backend paths and preserve the missing report endpoint error', async (context) => {
  const calls: { url: string; init?: RequestInit }[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, init });
    if (url.includes('/api/finance/budget-dashboard/')) return json({});
    if (url.includes('/api/department/dashboard/')) return json({});
    if (url.endsWith('/api/requisitions/budget/')) {
      return json({
        department: { id: 17, name: 'Procurement', code: 'PROC' },
        financial_year: null, available_years: [], has_budget: false,
        allocated: '0', pending: '0', committed: '0', spent: '0', available: '0',
        utilization_percent: null, cost_centers: [],
      });
    }
    if (url.includes('/api/reports/department-summary/')) return json({ detail: 'Not found.' }, 404);
    return json({ count: 0, next: null, previous: null, results: [] });
  }) as typeof fetch;
  context.after(() => { globalThis.fetch = originalFetch; });

  await loadFinanceBudgetDashboard({});
  await requisitionsApi.list();
  await getDepartmentDashboard();
  await new BudgetService().getDepartmentBudget();
  await requisitionsApi.listReview();
  await assert.rejects(reportsApi.departmentSummary(), (error: unknown) => {
    assert.ok(error instanceof ApiError);
    assert.equal(error.status, 404);
    return true;
  });

  const paths = calls.map(({ url }) => new URL(url, 'http://localhost').pathname);
  for (const path of [
    '/backend/api/finance/budget-dashboard/',
    '/backend/api/requisitions/my/',
    '/backend/api/department/dashboard/',
    '/backend/api/requisitions/budget/',
    '/backend/api/requisitions/review/',
    '/backend/api/reports/department-summary/',
  ]) assert.ok(paths.some((candidate) => candidate === path), `Missing request path ${path}`);
  assert.ok(calls.every(({ init }) => init?.credentials === 'include'));
});

test('unsafe CSRF failure fetches a fresh token and retries only once', async (context) => {
  const calls: string[] = [];
  let refreshes = 0;
  const data = new FormData();
  data.append('reason', 'Needs corrections');
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    if (String(input).endsWith('/auth/session/')) {
      refreshes += 1;
      return json({ csrfToken: `fresh-${refreshes}` });
    }
    assert.equal(init?.body, data);
    calls.push(new Headers(init?.headers).get('X-CSRFToken') ?? '');
    return json({ detail: 'CSRF Failed: CSRF token incorrect.' }, 403);
  }) as typeof fetch;
  context.after(() => { globalThis.fetch = originalFetch; });

  await request('/auth/session/');
  await assert.rejects(request('/api/finance/review/1/return/', { method: 'POST', body: data }), {
    status: 403,
  });
  assert.deepEqual(calls, ['fresh-1', 'fresh-2']);
  assert.equal(refreshes, 2);
});

test('permission errors keep backend detail without retrying and validation exposes field messages', async (context) => {
  const first = { detail: 'Only a verifier can approve this.' };
  const validation = { reason: ['Enter a reason.', 'Use at least ten characters.'], non_field_errors: ['Check your changes.'] };
  const replies = [json({ csrfToken: 'current' }), json(first, 403), json(validation, 400)];
  globalThis.fetch = (async () => {
    const next = replies.shift();
    assert.ok(next, 'Unexpected additional request');
    return next;
  }) as typeof fetch;
  context.after(() => { globalThis.fetch = originalFetch; });

  await request('/auth/session/');
  await assert.rejects(request('/api/finance/review/1/reject/', { method: 'POST' }), {
    status: 403, message: first.detail,
  });
  await assert.rejects(request('/api/finance/review/1/reject/', { method: 'POST' }), (error: unknown) => {
    assert.ok(error instanceof ApiError);
    assert.equal(error.status, 400);
    assert.deepEqual(error.fieldErrors, { reason: validation.reason });
    return true;
  });
  assert.equal(replies.length, 0);
});

test('uses the requested fallback for each response without a backend message', async (context) => {
  context.after(() => { globalThis.fetch = originalFetch; });
  const fallbacks = [
    [401, 'Your session ended. Sign in again.'],
    [403, 'You do not have permission to do this.'],
    [404, 'We could not find this.'],
    [409, 'This was already done or has changed. Refresh the page and try again.'],
    [429, 'Too many attempts. Wait a moment and try again.'],
    [500, 'Something went wrong on our side. Try again in a moment.'],
  ] as const;
  for (const [status, message] of fallbacks) {
    globalThis.fetch = (async () => json({}, status)) as typeof fetch;
    await assert.rejects(request('/api/finance/budget-dashboard/'), { status, message });
  }
});

test('401 rejects an authenticated request, signals the session handler, and leaves public calls isolated', async (context) => {
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const browser = new EventTarget();
  let expirations = 0;
  browser.addEventListener('greenhill:session-expired', () => { expirations += 1; });
  Object.defineProperty(globalThis, 'window', { configurable: true, value: browser });
  globalThis.fetch = (async (input) => String(input).endsWith('/auth/session/')
    ? json({ csrfToken: 'login-csrf' })
    : json({ detail: 'Authentication credentials were not provided.' }, 401)) as typeof fetch;
  context.after(() => {
    globalThis.fetch = originalFetch;
    if (previousWindow) Object.defineProperty(globalThis, 'window', previousWindow);
    else Reflect.deleteProperty(globalThis, 'window');
  });

  await assert.rejects(request('/api/finance/budget-dashboard/'), { status: 401 });
  await assert.rejects(requestWithoutAuth('/api/reports/types/'), { status: 401 });
  await assert.rejects(request('/api/auth/login/', { method: 'POST', body: '{}' }), { status: 401 });
  assert.equal(expirations, 1);
});

test('recovers from Django HTML CSRF errors on a replayable request', async (context) => {
  const replies = [
    json({ csrfToken: 'old-token' }),
    new Response('<h1>Forbidden (403)</h1><p>CSRF verification failed. Request aborted.</p>', { status: 403 }),
    json({ csrfToken: 'new-token' }),
    json({ saved: true }),
  ];
  const calls: RequestInit[] = [];
  globalThis.fetch = (async (_input, options) => {
    calls.push(options ?? {});
    const response = replies.shift();
    assert.ok(response);
    return response;
  }) as typeof fetch;
  context.after(() => { globalThis.fetch = originalFetch; });

  await request('/auth/session/');
  const body = JSON.stringify({ reason: 'Please review' });
  assert.deepEqual(await request('/api/finance/review/1/return/', { method: 'POST', body }), { saved: true });
  assert.equal(calls[1]?.body, body);
  assert.equal(calls[3]?.body, body);
  assert.equal(new Headers(calls[3]?.headers).get('X-CSRFToken'), 'new-token');
});
