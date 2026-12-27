import assert from 'node:assert/strict';
import test from 'node:test';
import { navigationForAccess } from '../src/config/navigation.ts';

import {
  INVITED_BOARD_WORKSPACE,
  roleProfileOptions,
  roleProfiles,
  usesNonApproverLayout,
  workspaceProfiles,
} from '../src/access/roleProfiles.ts';

test('Budget Holder sidebar exposes approval, budget submodules and workspace destinations', () => {
  const profile = roleProfiles['budget-holder'];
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

test('the Finance and CFO workspaces land on their own dashboards', () => {
  assert.deepEqual(workspaceProfiles(['finance']).map(({ id }) => id), ['finance']);
  assert.equal(workspaceProfiles(['finance'])[0]?.landingPage, 'Finance Dashboard');
  assert.deepEqual(workspaceProfiles(['cfo', 'finance']).map(({ id }) => id), ['cfo', 'finance']);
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
  const profile = roleProfiles['contract-officer'];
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
  const profile = roleProfiles['store-manager'];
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

test('the backend\'s workspace ids map to profiles; unknown ids grant nothing', () => {
  assert.deepEqual(workspaceProfiles(undefined), []);
  assert.deepEqual(workspaceProfiles([]), []);
  assert.deepEqual(workspaceProfiles(['Finance', 'admin', 'unknown']), []);
  assert.deepEqual(workspaceProfiles(['budget-holder'])[0], roleProfiles['budget-holder']);
  assert.deepEqual(workspaceProfiles(['supplier']).map(({ id }) => id), ['supplier']);
});

test('workspaces expose supported destinations and omit unavailable destinations', () => {
  assert.ok(roleProfiles.cfo.pages.includes('Purchase orders'));
  for (const profile of [roleProfiles.supplier]) {
    assert.ok(!profile.pages.includes('Personal settings'));
    assert.ok(profile.pages.includes('Notifications'));
  }
});

test('accounts switch among the assigned workspaces in the order the backend gives', () => {
  const ids = (workspaces: string[]) => workspaceProfiles(workspaces).map(({ id }) => id);
  assert.deepEqual(ids(['finance', 'general-user']), ['finance', 'general-user']);
  assert.deepEqual(ids(['procurement-officer', 'general-user', 'procurement-officer']), [
    'procurement-officer',
    'general-user',
  ]);
});

test('an invited Board member gets only the Board approvals page', () => {
  const [profile] = workspaceProfiles([INVITED_BOARD_WORKSPACE]);
  assert.equal(profile?.id, 'board-member');
  assert.deepEqual(profile?.pages, ['Board approvals']);
  assert.deepEqual(profile?.capabilities, []);
});

test('Budget Holder can open the configuration changes assigned to them', () => {
  // Cost centre and budget line changes wait for the owning budget holder's approval.
  assert.ok(roleProfiles['budget-holder'].pages.includes('Configuration approvals'));
});
