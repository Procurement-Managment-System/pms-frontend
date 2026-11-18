import assert from 'node:assert/strict';
import test from 'node:test';
import {
  navigation,
  navigationForAccess,
  procurementOfficerNavigation,
  storeManagerNavigation,
} from '../src/config/navigation.ts';
import {
  referenceSections,
  procurementSteps,
  configurationTabLabel,
} from '../src/data/system-admin/reference.ts';
import {
  normalizeConfigurationPage,
  isConfigurationPage,
} from '../src/data/system-admin/navigation.ts';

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

test('Store Manager navigation has its own main and store management destinations', () => {
  const pages = [
    'Dashboard',
    'Item Categorization',
    'Requests',
    'My Drafts',
    'Inventory & Stock',
    'Delivery & Inspection',
    'Goods Receipts',
    'Supplier Performance',
    'Returns & Damages',
    'Reports & Analytics',
  ];
  assert.deepEqual(
    navigationForAccess(pages).map(({ label }) => label),
    ['Dashboard', 'Item Categorization', 'Requests', 'Drafts', ...pages.slice(4)],
  );
  assert.deepEqual(
    storeManagerNavigation.map(({ label }) => label),
    ['Dashboard', 'Item Categorization', 'Requests', 'Drafts', ...pages.slice(4)],
  );
  assert.ok(procurementOfficerNavigation.some(({ label }) => label === 'Purchase Orders'));
  assert.ok(!storeManagerNavigation.some(({ label }) => label === 'Purchase Orders'));
});

test('workflow configuration has one destination under procurement', () => {
  assert.equal(
    navigation.some((item) => item.label === 'Workflow configuration'),
    false,
  );
  assert.equal(normalizeConfigurationPage('Workflow configuration'), 'Procurement configuration');
  assert.equal(isConfigurationPage('Workflow configuration'), false);
  assert.equal(isConfigurationPage('Procurement configuration'), true);
  const procurement = referenceSections.find((section) => section.id === 'policies')!;
  assert.deepEqual(procurement.tabs.map(configurationTabLabel), [
    'Purchase rules',
    'Catalogue & categories',
    'Approval matrix',
    'Supplier performance',
  ]);
  const workflow = procurementSteps.find((step) => step.id === 'approval')!;
  assert.equal(workflow.name, 'Approval workflow');
  assert.deepEqual(
    workflow.groups.map((group) => group.tab),
    ['Approval levels', 'Evaluation boards', 'Delegation', 'Escalation', 'Emergency & exceptions'],
  );
  const locations = [
    ...procurement.tabs,
    ...procurementSteps.flatMap((step) => step.groups.map((group) => group.tab)),
  ];
  assert.equal(
    new Set(locations).size,
    locations.length,
    'Each configuration has a single navigation location',
  );
});
