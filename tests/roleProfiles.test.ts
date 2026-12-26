import assert from 'node:assert/strict';
import test from 'node:test';
import { navigationForAccess } from '../src/config/navigation.ts';

import {
  accessProfileForRoles,
  assignedWorkspaceProfiles,
  roleProfileOptions,
  roleProfiles,
  usesNonApproverLayout,
} from '../src/access/roleProfiles.ts';

test('Budget Holder sidebar exposes approval, budget submodules and workspace destinations', () => {
  const profile = accessProfileForRoles(['Budget Holder']);
  assert.ok(profile);
  assert.deepEqual(
    navigationForAccess(profile.pages).map(({ label, displayLabel }) => [
      label,
      displayLabel || label,
    ]),
    [
      ['Approval queue', 'Approval'],
      ['Allocated Budget', 'Allocated Budget'],
      ['Committed Budget', 'Committed Budget'],
      ['Available Budget', 'Available Budget'],
      ['Exceptional Budget', 'Exceptional Budget'],
      ['Reports', 'Reports'],
      ['Purchase orders', 'Purchase orders'],
      ['Contracts', 'Contracts'],
    ],
  );
  // Review actions and department approvals stay available inside the workspace.
  for (const page of [
    'Budget availability',
    'Review request',
    'Approve request',
    'Return request',
    'Reject request',
    'Department approvals',
  ]) {
    assert.ok(profile.pages.includes(page), `${page} remains available inside the workspace`);
  }
});

test('Finance and CFO have the audit destination, and Budget Holder has no audit access', () => {
  for (const profile of [roleProfiles.finance, roleProfiles.cfo]) {
    assert.ok(profile.pages.includes('Audit trail'));
    assert.ok(navigationForAccess(profile.pages).some(({ label }) => label === 'Audit trail'));
  }
  assert.ok(!roleProfiles['budget-holder'].pages.some((page) => /audit trail/i.test(page)));
});

test('internal requester roles can open the shared create-request flow', () => {
  // Board members only review Board items, Internal Auditors are read-only, and suppliers use
  // supplier-specific workflows. Store Managers use the same owner-only request flow as staff.
  const excluded = ['supplier', 'board-member', 'internal-auditor'];
  for (const profile of Object.values(roleProfiles)) {
    assert.equal(
      profile.capabilities.includes('createRequisition'),
      !excluded.includes(profile.id),
      profile.label,
    );
  }
});

test('Reviewer is available as a ready preview role', () => {
  const profile = roleProfiles.reviewer;

  assert.equal(profile.id, 'reviewer');
  assert.equal(roleProfileOptions.find(({ label }) => label === 'Reviewer')?.id, 'reviewer');
  assert.equal(profile.label, 'Reviewer');
  assert.equal(profile.screenStatus, 'ready');
  assert.equal(profile.landingPage, 'Reviewer Workspace');
  assert.ok(profile.capabilities.includes('reviewRequests'));
  assert.ok(profile.capabilities.includes('approveRequests'));
  assert.ok(profile.capabilities.includes('createRequisition'));
});

test('Finance role opens the finance workspace while CFO roles keep their existing workspace', () => {
  assert.equal(accessProfileForRoles(['Finance'])?.id, 'finance');
  assert.equal(accessProfileForRoles(['Finance Officer'])?.id, 'finance');
  assert.equal(accessProfileForRoles(['finance-officer']), null);
  assert.equal(accessProfileForRoles(['finance_officer']), null);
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
    'reviewer',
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

test('Store Manager has requester tools without Procurement Officer access', () => {
  const profile = accessProfileForRoles(['Store Manager']);
  assert.ok(profile);
  assert.equal(profile.id, 'store-manager');
  assert.equal(profile.screenStatus, 'ready');
  assert.equal(profile.landingPage, 'Dashboard');
  assert.ok(profile.capabilities.includes('createRequisition'));
  for (const page of [
    'Dashboard',
    'Inventory & Stock',
    'Purchase Orders',
    'Goods Received Notes',
    'Goods Return Notes',
    'Reports & Analytics',
    'Create Requisition',
    'Requests',
    'Item Categorization',
    'My Drafts',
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

test('restrictive backend groups take priority and unknown groups grant no access', () => {
  assert.equal(accessProfileForRoles(['Procurement Manager'])?.id, 'procurement-officer');
  assert.equal(accessProfileForRoles(['System Administrator', 'Supplier'])?.id, 'supplier');
  assert.equal(accessProfileForRoles(['Finance', 'Store Manager'])?.id, 'store-manager');
  assert.equal(accessProfileForRoles(['Store Manager', 'Supplier'])?.id, 'supplier');
  assert.equal(accessProfileForRoles(['Unrecognised group']), null);
  assert.equal(accessProfileForRoles(['System Administrator', 'Finance'])?.id, 'system-admin');
  assert.equal(accessProfileForRoles(['General User', 'Finance'])?.id, 'general-user');
});

test('workspaces expose supported destinations and omit unavailable destinations', () => {
  assert.ok(roleProfiles.cfo.pages.includes('Purchase orders'));
  for (const profile of [roleProfiles.supplier]) {
    assert.ok(!profile.pages.includes('Personal settings'));
    assert.ok(profile.pages.includes('Notifications'));
  }
});

test('accounts can switch among assigned workspaces while restrictive roles retain precedence', () => {
  const ids = (roles: string[]) => assignedWorkspaceProfiles(roles).map((role) => role.id);
  assert.deepEqual(ids(['General User', 'Finance Officer', 'Finance']), [
    'finance',
    'general-user',
  ]);
  assert.deepEqual(ids(['Supplier', 'Finance Officer']), ['supplier']);
  assert.deepEqual(ids(['Store Manager', 'General User']), ['store-manager']);
});

test('Budget Holder can open the configuration changes assigned to them', () => {
  // Cost centre and budget line changes wait for the owning budget holder's approval.
  assert.ok(roleProfiles['budget-holder'].pages.includes('Configuration approvals'));
});

test('a dedicated Procurement workspace already includes personal requester pages', () => {
  const roles = ['General User', 'Procurement Officer'];
  assert.equal(accessProfileForRoles(roles)?.id, 'procurement-officer');
  assert.deepEqual(assignedWorkspaceProfiles(roles).map(({ id }) => id), [
    'procurement-officer',
  ]);
});

test('Admin and reviewer do not receive a redundant General User workspace', () => {
  const ids = (roles: string[]) => assignedWorkspaceProfiles(roles).map(({ id }) => id);
  assert.deepEqual(ids(['System Administrator', 'General User']), ['system-admin']);
  assert.deepEqual(ids(['Reviewer', 'General User']), ['reviewer']);
  assert.deepEqual(ids(['General User']), ['general-user']);
  assert.deepEqual(ids(['System Administrator', 'Reviewer', 'General User']), ['system-admin', 'reviewer']);
});
