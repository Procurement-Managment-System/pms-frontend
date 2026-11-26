import assert from 'node:assert/strict';
import test from 'node:test';
import { can, roleProfiles } from '../src/access/roleProfiles.ts';
import { navigationForAccess, requestNavigationForAccess } from '../src/config/navigation.ts';
import { operationsGroups } from '../src/components/layout/sidebar/navGroups.ts';

test('Store Manager can use the existing owner-scoped requester pages', () => {
  const profile = roleProfiles['store-manager'];
  assert.ok(can(profile, 'createRequisition'));
  for (const page of ['Create Requisition', 'Requests', 'Item Categorization', 'My Drafts']) {
    assert.ok(profile.pages.includes(page), page);
  }
});

test('Store Manager requester links are grouped in the requested order', () => {
  const profile = roleProfiles['store-manager'];
  const requests = operationsGroups({
    role: profile.id,
    items: navigationForAccess(profile.pages),
    requestItems: requestNavigationForAccess(profile.pages),
    showDashboard: true,
    showCreateRequisition: can(profile, 'createRequisition'),
  }).find((group) => group.title === 'MY REQUESTS');

  const groupTitles = operationsGroups({
    role: profile.id,
    items: navigationForAccess(profile.pages),
    requestItems: requestNavigationForAccess(profile.pages),
    showDashboard: true,
    showCreateRequisition: can(profile, 'createRequisition'),
  }).map((group) => group.title);

  assert.equal(groupTitles.at(-1), 'MY REQUESTS');
  assert.deepEqual(
    requests?.items.map((item) => item.displayLabel || item.label),
    ['Create request', 'My requests', 'Item Categorization', 'My drafts'],
  );
});
