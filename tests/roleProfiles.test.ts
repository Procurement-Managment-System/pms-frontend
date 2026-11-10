import assert from 'node:assert/strict';
import test from 'node:test';
import {
  accessProfileForRoles,
  roleProfiles,
  usesNonApproverLayout,
} from '../src/access/roleProfiles.ts';

test('internal requester roles can open the shared create-request flow', () => {
  for (const profile of Object.values(roleProfiles).filter(({ id }) => id !== 'supplier')) {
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
  assert.equal(accessProfileForRoles(['  FINANCE  '])?.landingPage, 'Finance Dashboard');
  assert.equal(accessProfileForRoles(['CFO'])?.id, 'cfo');
  assert.equal(accessProfileForRoles(['Finance Officer'])?.id, 'cfo');
});

test('all non-approving roles use the common dashboard and shell', () => {
  const shared = Object.values(roleProfiles)
    .filter(usesNonApproverLayout)
    .map(({ id }) => id);
  assert.deepEqual(shared, [
    'system-admin',
    'general-user',
    'procurement-officer',
    'supplier',
    'store-manager',
  ]);
  assert.equal(roleProfiles['store-manager'].landingPage, 'Dashboard');
  assert.ok(roleProfiles['store-manager'].pages.includes('Dashboard'));
});

test('future roles select the common layout by approval capability, not role name or review access', () => {
  assert.equal(usesNonApproverLayout({ capabilities: [] }), true);
  assert.equal(usesNonApproverLayout({ capabilities: ['reviewRequests', 'manageWorkflow'] }), true);
  assert.equal(usesNonApproverLayout({ capabilities: ['approveRequests'] }), false);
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
