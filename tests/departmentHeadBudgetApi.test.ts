import assert from 'node:assert/strict';
import test from 'node:test';
import { BudgetService } from '../src/api/budgets/BudgetService.ts';

const budgetResponse = {
  department: { id: 17, name: 'Procurement', code: 'PROC' },
  financial_year: { id: 4, name: '2026/2027', start_date: '2026-07-01', end_date: '2027-06-30', is_closed: false },
  available_years: [{ id: 4, name: '2026/2027' }],
  has_budget: false,
  allocated: '0.00',
  pending: '0.00',
  committed: '0.00',
  spent: '0.00',
  available: '0.00',
  utilization_percent: null,
  cost_centers: [],
};

test('assigned budgets use the signed-in assignment endpoint instead of the administrator list', async (context) => {
  const originalFetch = globalThis.fetch;
  const calls: { url: string; credentials?: RequestCredentials }[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, credentials: init?.credentials });
    const path = new URL(url, 'http://fixture.test').pathname;
    if (path.endsWith('/api/cost-centers/')) {
      return new Response(JSON.stringify({ detail: 'System administrator access is required.' }), { status: 403 });
    }
    const body = url.endsWith('/api/auth/session/')
      ? { authenticated: true, user: { id: '11' } }
      : path.endsWith('/api/cost-centers/assigned/')
        ? { count: 4, next: null, previous: null, results: [
            { id: 1, owner_id: 11, department_id: 17, is_active: true },
            { id: 2, owner_id: 11, department_id: 17, is_active: true },
            { id: 3, owner_id: 22, department_id: 99, is_active: true },
            { id: 4, owner_id: 11, department_id: 98, is_active: false },
          ] }
        : budgetResponse;
    return new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });
  }) as typeof fetch;
  context.after(() => { globalThis.fetch = originalFetch; });

  const result = await new BudgetService().getAssignedDepartmentBudgets();

  assert.deepEqual(result.map((item) => item.department.id), [17]);
  assert.deepEqual(calls.map((item) => item.url), [
    '/backend/api/auth/session/',
    '/backend/api/cost-centers/assigned/?page=1',
    '/backend/api/requisitions/budget/?department=17',
  ]);
  assert.ok(calls.every((item) => item.credentials === 'include'));
});

test('a signed-in person with no cost-centre assignment receives an empty budget list', async (context) => {
  const originalFetch = globalThis.fetch;
  const urls: string[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    urls.push(url);
    const body = url.endsWith('/api/auth/session/')
      ? { authenticated: true, user: { id: '11' } }
      : { count: 0, next: null, previous: null, results: [] };
    return new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });
  }) as typeof fetch;
  context.after(() => { globalThis.fetch = originalFetch; });
  assert.deepEqual(await new BudgetService().getAssignedDepartmentBudgets(), []);
  assert.equal(urls.length, 2);
});

test('department budget uses the authenticated backend route and preserves missing allocation as unavailable', async (context) => {
  const originalFetch = globalThis.fetch;
  const calls: { input: string; init?: RequestInit }[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    calls.push({ input: url, init });
    const body = url.endsWith('/api/requisitions/budget/') ? budgetResponse : [];
    return new Response(JSON.stringify(body), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  }) as typeof fetch;
  context.after(() => { globalThis.fetch = originalFetch; });

  const result = await new BudgetService().getDepartmentBudget();

  assert.equal(calls[0]?.input, '/backend/api/requisitions/budget/');
  assert.equal(calls[0]?.init?.method ?? 'GET', 'GET');
  assert.equal(calls[0]?.init?.credentials, 'include');
  assert.equal(new Headers(calls[0]?.init?.headers).has('X-PMS-Preview-User'), false);
  assert.equal(result.department.id, 17);
  assert.equal(result.financialYear?.name, '2026/2027');
  assert.equal(result.allocation, null);
  assert.equal(result.available, null);
  assert.equal(result.utilizationPercent, null);
  assert.match(result.allocationUnavailableReason, /No budget has been allocated/);
  assert.equal(result.committed, 0);
  assert.equal(result.pending, 0);
});

test('department budget maps allocated backend decimal strings to numeric totals', async (context) => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    const body = url.endsWith('/api/requisitions/budget/')
      ? { ...budgetResponse, has_budget: true, allocated: '12500.50', committed: '2100.25', spent: '800.00', available: '9600.25', utilization_percent: '23.20' }
      : [];
    return new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });
  }) as typeof fetch;
  context.after(() => { globalThis.fetch = originalFetch; });

  const result = await new BudgetService().getDepartmentBudget();

  assert.equal(result.allocation, 12500.5);
  assert.equal(result.committed, 2100.25);
  assert.equal(result.spent, 800);
  assert.equal(result.available, 9600.25);
  assert.equal(result.utilizationPercent, 23.2);
  assert.equal(result.allocationUnavailableReason, '');
});
