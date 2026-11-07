import assert from 'node:assert/strict';
import test from 'node:test';
import {
  accessProfileForRoles,
  roleProfiles,
  usesNonApproverLayout,
} from '../src/access/roleProfiles.ts';

test('every user role can open the shared create-request flow', () => {
  for (const profile of Object.values(roleProfiles)) {
    assert.ok(profile.capabilities.includes('createRequisition'), profile.label);
  }
});

test('department head is available as a ready preview role', () => {
  const profile = roleProfiles['department-head'];

  assert.equal(profile.label, 'Department Head');
  assert.equal(profile.screenStatus, 'ready');
  assert.equal(profile.landingPage, 'Department Head Workspace');
  assert.ok(profile.capabilities.includes('createRequisition'));
});

test('Finance role opens the finance workspace while CFO roles keep their existing workspace', () => {
  assert.equal(accessProfileForRoles(['Finance']).id, 'finance');
  assert.equal(accessProfileForRoles(['  FINANCE  ']).landingPage, 'Finance Dashboard');
  assert.equal(accessProfileForRoles(['CFO']).id, 'cfo');
  assert.equal(accessProfileForRoles(['Finance Officer']).id, 'cfo');
});

test('only the four non-approving roles use the common dashboard and shell', () => {
  const shared = Object.values(roleProfiles)
    .filter(usesNonApproverLayout)
    .map(({ id }) => id);
  assert.deepEqual(shared, [
    'system-admin',
    'general-user',
    'procurement-officer',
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
