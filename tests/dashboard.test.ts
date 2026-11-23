import assert from 'node:assert/strict';
import test from 'node:test';
import { loadFinanceBudgetDashboard } from '../src/api/budgets/financeDashboard.ts';
import { parseDashboard } from '../src/api/admin-dashboard/schema.ts';
import { dashboardApi } from '../src/api/admin-dashboard/dashboard.ts';

const emptyDashboard = {
  stats: {
    totalUsers: 0,
    activeUsers: 0,
    pendingActivation: 0,
    inactiveUsers: 0,
    configuredRoles: 0,
  },
  users: [],
  roles: [],
  activity: { total: 0, changePercent: null, points: [], records: [] },
  configuration: [],
  notifications: [],
  workspaces: [],
  currentWorkspaceId: '',
  profile: { name: '', initials: '' },
};

test('accepts a legitimate empty database response without inventing records', () => {
  assert.deepEqual(parseDashboard(emptyDashboard), emptyDashboard);
});

test('activity filters reach one authenticated scoped endpoint without a system-wide overwrite', async (context) => {
  const calls: URL[] = [];
  const payload = {
    ...emptyDashboard,
    activity: { total: 2, changePercent: null, records: [], points: [{ date: '2025-12-31', label: 'Dec 31', value: 2 }] },
  };
  context.mock.method(globalThis, 'fetch', async (input: string, options: RequestInit) => {
    calls.push(new URL(input, 'http://localhost'));
    assert.equal(options.credentials, 'include');
    return Response.json(payload);
  });
  const result = await dashboardApi.load(30, 'Main Campus', new AbortController().signal,
    { from: '2025-12-31', to: '2026-01-02' }, { module: 'configuration', status: 'success' });
  assert.deepEqual(result, payload);
  assert.equal(calls.length, 1);
  assert.equal(calls[0]!.pathname, '/backend/api/frontend/dashboard/');
  for (const [key, value] of Object.entries({ from: '2025-12-31', to: '2026-01-02', workspaceId: 'Main Campus', module: 'configuration', status: 'success' })) {
    assert.equal(calls[0]!.searchParams.get(key), value);
  }
});
test('rejects missing fields and non-JSON API shapes before rendering', () => {
  for (const payload of [null, '<html>Login</html>', {}, { users: [] }]) {
    assert.throws(() => parseDashboard(payload), /incompatible dashboard response/);
  }
});
test('rejects invalid totals and malformed activity points', () => {
  assert.throws(() =>
    parseDashboard({ ...emptyDashboard, stats: { ...emptyDashboard.stats, totalUsers: '148' } }),
  );
  assert.throws(() =>
    parseDashboard({
      ...emptyDashboard,
      activity: { ...emptyDashboard.activity, points: [{ label: 'Today', value: -1 }] },
    }),
  );
});


test('Finance dashboard sends budget filters to the authenticated backend and preserves decimal balances', async (context) => {
  const payload = {
    financial_years: [{ id: 1, name: 'FY 2025/26', is_current: false }],
    campuses: [{ id: 2, name: 'Main' }],
    departments: [{ id: 3, name: 'Science', campus_id: 2 }],
    summary: { allocated: '1500.00', committed: '80.00', spent: '20.00', remaining: '1400.00' },
    monthly_spend: [{ month: 'Jul 2025', committed: '80.00', spent: '20.00' }],
    department_budgets: [{ id: 3, name: 'Science', campus: 'Main', allocated: '1500.00', committed: '80.00', spent: '20.00', remaining: '1400.00' }],
    calculation_basis: 'Verified requisition estimated costs',
  };
  const urls: URL[] = [];
  context.mock.method(globalThis, 'fetch', async (input: string, options: RequestInit) => {
    urls.push(new URL(input, 'http://localhost'));
    assert.equal(options.credentials, 'include');
    return Response.json(payload);
  });
  assert.deepEqual(await loadFinanceBudgetDashboard({ financialYear: '1', campus: '2', department: '3' }), payload);
  assert.equal(urls[0].pathname, '/backend/api/finance/budget-dashboard/');
  assert.equal(urls[0].searchParams.get('financial_year'), '1');
  assert.equal(urls[0].searchParams.get('campus'), '2');
  assert.equal(urls[0].searchParams.get('department'), '3');
  await loadFinanceBudgetDashboard({});
  assert.equal(urls[1].search, '');
});
