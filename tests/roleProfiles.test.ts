import assert from 'node:assert/strict';
import test from 'node:test';
import { navigationForAccess } from '../src/config/navigation.ts';

import {
  accessProfileForRoles,
  roleProfiles,
  usesNonApproverLayout,
} from '../src/access/roleProfiles.ts';

test('Budget Holder sidebar uses existing overview, approval and finance destinations', () => {
  const profile = accessProfileForRoles(['Budget Holder']);
  assert.ok(profile);
  assert.deepEqual(
    navigationForAccess(profile.pages).map(({ label, displayLabel }) => [
      label,
      displayLabel || label,
    ]),
    [
      ['Review Requests', 'Request Review'],
      ['Approval queue', 'Approval'],
      ['Budget availability', 'Budget'],
      ['Reports', 'Reports'],
      ['Audit Trail', 'Audit Trail'],
    ],
  );
  // Department approvals is a tab of the Approval page, not a sidebar item.
  for (const page of ['Review request', 'Approve request', 'Return request', 'Reject request', 'Department approvals']) {
    assert.ok(profile.pages.includes(page), `${page} remains available inside the workspace`);
  }
});

test('Audit Trail appears below Reports only in the Budget Holder sidebar', () => {
  const budgetHolderProfile = accessProfileForRoles(['Budget Holder']);
  assert.ok(budgetHolderProfile);
  const budgetHolderLabels = navigationForAccess(budgetHolderProfile.pages).map(({ label }) => label);
  const reportsIndex = budgetHolderLabels.indexOf('Reports');

  assert.ok(reportsIndex >= 0);
  assert.equal(budgetHolderLabels[reportsIndex + 1], 'Audit Trail');

  const profile = accessProfileForRoles(['Finance']);
  assert.ok(profile);
  assert.ok(!navigationForAccess(profile.pages).some(({ label }) => label === 'Audit trail'));
});

test('internal requester roles can open the shared create-request flow', () => {
  // Board members only review Board items: no routine transactions such as new requisitions.
  for (const profile of Object.values(roleProfiles).filter(({ id }) => id !== 'supplier' && id !== 'board-member')) {
    assert.ok(profile.capabilities.includes('createRequisition'), profile.label);
  }
  assert.ok(!roleProfiles.supplier.capabilities.includes('createRequisition'));
});

test('department head is available as a ready preview role', () => {
  const profile = roleProfiles['department-head'];

  assert.equal(profile.label, 'Department Head');
  assert.equal(profile.screenStatus, 'ready');
  assert.equal(profile.landingPage, 'Department Head Workspace');
  assert.ok(profile.capabilities.includes('createRequisition'));
});

test('Finance role opens the finance workspace while CFO roles keep their existing workspace', () => {
  assert.equal(accessProfileForRoles(['Finance'])?.id, 'finance');
  assert.equal(accessProfileForRoles(['Finance Officer'])?.id, 'finance');
  assert.equal(accessProfileForRoles(['finance-officer'])?.id, 'finance');
  assert.equal(accessProfileForRoles(['  FINANCE  '])?.landingPage, 'Finance Dashboard');
  assert.equal(accessProfileForRoles(['CFO'])?.id, 'cfo');
  assert.equal(accessProfileForRoles(['Chief Financial Officer'])?.id, 'cfo');
  assert.equal(accessProfileForRoles(['chief financial officer'])?.id, 'cfo');
  assert.equal(accessProfileForRoles(['Finance', 'CFO'])?.id, 'cfo');
});

test('the original frame is reserved for System Admin, General User and Supplier', () => {
  assert.deepEqual(
    Object.values(roleProfiles)
      .filter(usesNonApproverLayout)
      .map(({ id }) => id),
    ['system-admin', 'general-user', 'supplier'],
  );
  for (const id of [
    'department-head',
    'finance',
    'cfo',
    'budget-holder',
    'procurement-officer',
    'store-manager',
    'contract-officer',
  ] as const)
    assert.equal(usesNonApproverLayout(roleProfiles[id]), false, id);
});

test('contract officers resolve to one shared operational workspace with all contract destinations', () => {
  const profile = accessProfileForRoles(['Contract Officer']);
  assert.ok(profile);
  assert.equal(profile.id, 'contract-officer');
  assert.equal(profile.landingPage, 'Contract Overview');
  assert.deepEqual(
    navigationForAccess(profile.pages).map((item) => item.label),
    ['Contract Overview', 'Contract Register'],
  );
  for (const page of [
    'Contract Register',
    'Contract Reviews',
    'Contract Lifecycle',
    'Contract Documents',
    'Contract Sign-off',
    'Contract Alerts',
  ])
    assert.ok(profile.pages.includes(page), page);
});

test('Store Manager has a dedicated operational profile without Procurement Officer access', () => {
  const profile = accessProfileForRoles(['Store Manager']);
  assert.ok(profile);
  assert.equal(profile.id, 'store-manager');
  assert.equal(profile.screenStatus, 'ready');
  assert.equal(profile.landingPage, 'Dashboard');
  assert.deepEqual(profile.capabilities, ['createRequisition']);
  for (const page of [
    'Dashboard',
    'Inventory & Stock',
    'Delivery Tracking',
    'Receive Goods',
    'Goods Received Notes',
    'Goods Return Notes',
    'Purchase Orders',
    'Reports & Analytics',
    'Notifications',
    'Personal settings',
  ])
    assert.ok(profile.pages.includes(page), `${page} is available to Store Manager`);
  for (const page of [
    'Supplier Management',
    'Sourcing & RFQs',
    'Bid Evaluation',
    'Create Purchase Order',
    'Deliveries',
    'Contracts',
    'Reports',
  ])
    assert.ok(!profile.pages.includes(page), `${page} stays outside Store Manager access`);
  assert.ok(!profile.capabilities.includes('manageProcurement'));
  assert.ok(!profile.capabilities.includes('manageDeliveries'));
  assert.equal(usesNonApproverLayout(profile), false);
});

test('Budget Holder role names resolve to the Budget Holder workspace', () => {
  for (const role of ['Budget Holder', 'budget_holder', 'budget-holder']) {
    assert.equal(accessProfileForRoles([role])?.id, 'budget-holder');
  }
});

test('missing or unknown roles do not receive an access profile', () => {
  assert.equal(accessProfileForRoles([]), null);
  assert.equal(accessProfileForRoles(['Unrecognized Role']), null);
});
