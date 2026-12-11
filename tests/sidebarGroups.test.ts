import assert from 'node:assert/strict';
import test from 'node:test';
import { can, roleProfiles, usesNonApproverLayout } from '../src/access/roleProfiles.ts';
import { navigationForAccess, requestNavigationForAccess } from '../src/config/navigation.ts';
import {
  destinationFor,
  isCurrentItem,
  operationsGroups,
  supplierGroups,
  workspaceGroupTitle,
} from '../src/components/layout/sidebar/navGroups.ts';

const profiles = Object.values(roleProfiles);

// The sidebar's workspace look is only for these three roles; every other role gets the
// operations look. This is why the old per-role style flags for other roles were removed.
test('only System Admin, General User and Supplier use the workspace sidebar', () => {
  const workspaceRoles = profiles
    .filter(usesNonApproverLayout)
    .map((profile) => profile.id)
    .sort();
  assert.deepEqual(workspaceRoles, ['general-user', 'supplier', 'system-admin']);
});

function groupsFor(id: string) {
  const access = profiles.find((profile) => profile.id === id);
  assert.ok(access, id);
  return operationsGroups({
    role: access.id,
    items: navigationForAccess(access.pages),
    requestItems: requestNavigationForAccess(access.pages),
    showDashboard: access.pages.includes('Dashboard'),
    showCreateRequisition: can(access, 'createRequisition'),
  })
    .filter((group) => group.items.length)
    .map((group) => [group.title, group.items.map((item) => item.displayLabel || item.label)]);
}

test('request-creating operations roles have a MAIN group and a REQUESTS group', () => {
  // Reviewers, Board members and Internal Auditors review or inspect requests without creating them.
  const requestReadOnly = ['Reviewer', 'Board Member', 'Internal Auditor'];
  for (const access of profiles.filter((profile) => !usesNonApproverLayout(profile) && !requestReadOnly.includes(profile.label))) {
    const titles = groupsFor(access.id).map(([title]) => title);
    assert.equal(titles[0], 'MAIN', access.id);
    assert.ok(titles.includes(access.id === 'store-manager' ? 'MY REQUESTS' : 'REQUESTS'), access.label);
  }
});

test('Reviewer has a MAIN group without a request-creation group', () => {
  const reviewer = profiles.find((profile) => profile.label === 'Reviewer');
  assert.ok(reviewer);
  const groups = groupsFor(reviewer.id).map(([title]) => title);
  assert.equal(groups[0], 'MAIN');
  assert.ok(!groups.includes('REQUESTS'));
});

test('the Store Manager sidebar consolidates purchase orders and receiving', () => {
  const titles = groupsFor('store-manager').map(([title]) => title);
  assert.deepEqual(titles, ['MAIN', 'ORDERS & RECEIVING', 'REPORTS & ACTIVITY', 'MY REQUESTS']);
  const requests = groupsFor('store-manager').find(([title]) => title === 'MY REQUESTS');
  assert.deepEqual(requests?.[1], [
    'Create request',
    'My requests',
    'Item Categorization',
    'My drafts',
  ]);
  const receiving = groupsFor('store-manager').find(([title]) => title === 'ORDERS & RECEIVING');
  assert.deepEqual(receiving?.[1], ['Purchase Orders', 'Goods Received Notes', 'Goods Return Notes']);
});

test('CFO and Finance audit trails sit in the finance group', () => {
  for (const id of ['cfo', 'finance']) {
    const finance = groupsFor(id).find(([title]) => title === 'FINANCE');
    assert.ok(finance, id);
    assert.ok(
      (finance[1] as string[]).some((label) => /audit trail/i.test(label)),
      id,
    );
  }
});

test('operations dashboards are labelled Overview and Requests is labelled My Requests', () => {
  const groups = groupsFor('procurement-officer');
  const labels = groups.flatMap(([, items]) => items as string[]);
  assert.ok(labels.includes('Overview'));
  assert.ok(!labels.some((label) => /dashboard$/i.test(label)));
  assert.ok(labels.includes('My Requests'));
});

test('the Supplier sidebar has a MAIN and a MANAGE heading', () => {
  const supplier = roleProfiles.supplier;
  const groups = supplierGroups(navigationForAccess(supplier.pages), true);
  assert.deepEqual(
    groups.map((group) => group.title),
    ['MAIN', 'MANAGE'],
  );
  assert.equal(groups[0].items[0].label, 'Dashboard');
});

test('the first workspace group is named for the role', () => {
  assert.equal(workspaceGroupTitle('general-user'), 'MY WORKSPACE');
  assert.equal(workspaceGroupTitle('system-admin'), 'ADMINISTRATION');
});

test('Drafts opens My Drafts, and contract pages select the contract register', () => {
  assert.equal(destinationFor('Drafts'), 'My Drafts');
  assert.ok(isCurrentItem('My Drafts', 'Drafts'));
  assert.ok(isCurrentItem('Contract Details', 'Contract Register'));
  assert.ok(!isCurrentItem('Contract Overview', 'Contract Register'));
});
