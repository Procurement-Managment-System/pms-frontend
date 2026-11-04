import assert from 'node:assert/strict';
import test from 'node:test';
import { accessProfileForRoles, roleProfiles } from '../src/access/roleProfiles.ts';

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
