import assert from 'node:assert/strict';
import test from 'node:test';
import { parseDashboard } from '../src/features/admin-dashboard/api/schema.ts';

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
