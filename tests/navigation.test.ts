import assert from 'node:assert/strict';
import { LuChartColumn, LuLayoutDashboard } from 'react-icons/lu';
import test from 'node:test';
import {
  executiveNavigation,
  navigation,
  navigationForAccess,
} from '../src/config/navigation.ts';

test('account navigation uses the shared link definitions and stable order', () => {
  const items = navigationForAccess(['Support & activity', 'Organisations']);
  assert.deepEqual(
    items.map((item) => item.label),
    ['Organisations', 'Support & activity'],
  );
  assert.equal(
    items[0],
    navigation.find((item) => item.label === 'Organisations'),
  );
});
test('non-navigation pages are excluded from shared navigation links', () => {
  assert.deepEqual(navigationForAccess(['Users & Permissions']), []);
});
test('explicitly empty access grants no module links and unknown links are ignored', () => {
  assert.deepEqual(navigationForAccess([]), []);
  assert.deepEqual(navigationForAccess(['unknown']), []);
});
test('existing administrator payloads retain their navigation until account grants are supplied', () => {
  assert.equal(navigationForAccess(), navigation);
});
test('standard administrator navigation includes reports but excludes executive dashboard', () => {
  assert.deepEqual(
    navigation.map((item) => item.label),
    [
      'Organisations',
      'Configuration proposals',
      'Procurement configuration',
      'Workflow configuration',
      'System settings',
      'Support & activity',
      'Reports',
    ],
  );
  const reports = navigation.find((item) => item.label === 'Reports');
  assert.ok(reports);
  assert.equal(reports.icon, LuChartColumn);
});
test('executive navigation has reports with the shared chart icon and dashboard layout icon', () => {
  const reports = executiveNavigation.find((item) => item.label === 'Reports');
  const dashboard = executiveNavigation.find((item) => item.label === 'Executive Dashboard');

  assert.ok(reports);
  assert.ok(dashboard);
  assert.equal(reports.icon, LuChartColumn);
  assert.equal(dashboard.icon, LuLayoutDashboard);
});
