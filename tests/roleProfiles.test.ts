import assert from 'node:assert/strict';
import test from 'node:test';
import { roleProfiles } from '../src/access/roleProfiles.ts';

test('department head is available as a ready preview role', () => {
  const profile = roleProfiles['department-head'];

  assert.equal(profile.label, 'Department Head');
  assert.equal(profile.screenStatus, 'ready');
  assert.equal(profile.landingPage, 'Department Head Workspace');
  assert.ok(profile.capabilities.includes('createRequisition'));
});
