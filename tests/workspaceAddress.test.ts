import test from 'node:test';
import assert from 'node:assert/strict';
import { accessProfileForRoles, roleProfiles } from '../src/access/roleProfiles.ts';
import { canOpenWorkspaceAddress } from '../src/app/routes/workspaceAddress.ts';

const cases = [
  ['Reviewer', '/department-head/approvals', '/payments'],
  ['budget-holder', '/department-approvals', '/audit-trail'],
  ['finance', '/audit-trail', '/receive-goods'],
  ['cfo', '/audit-trail', '/supplier-management'],
  ['procurement-officer', '/requisitions/42/edit', '/financial-coding'],
  ['supplier', '/supplier-requisition-details', '/requisitions/42/edit'],
  ['store-manager', '/purchase-orders', '/receive-goods'],
] as const;

for (const [role, allowed, denied] of cases) {
  test(role + ' can mount only its own workspace addresses', () => {
    const profile = role === 'Reviewer'
      ? accessProfileForRoles(['Reviewer'])
      : roleProfiles[role as keyof typeof roleProfiles];
    assert.ok(profile);
    assert.equal(canOpenWorkspaceAddress(profile, '/'), true);
    assert.equal(canOpenWorkspaceAddress(profile, allowed), true);
    assert.equal(canOpenWorkspaceAddress(profile, denied), false);
  });
}

test('out-of-scope workspaces still delegate routing to their existing shell', () => {
  for (const role of ['system-admin', 'general-user', 'contract-officer'] as const) {
    assert.equal(canOpenWorkspaceAddress(roleProfiles[role], '/old-link'), true);
  }
});
