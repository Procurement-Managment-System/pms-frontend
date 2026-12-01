import assert from 'node:assert/strict';
import test from 'node:test';
import { roleProfiles, can } from '../src/access/roleProfiles.ts';
import { navigationForAccess, requestNavigationForAccess } from '../src/config/navigation.ts';
import {
  CREATE_REQUISITION,
  destinationFor,
  procurementConfigurationItems,
  referenceSidebarMenu,
} from '../src/components/layout/sidebar/navGroups.ts';

for (const profile of Object.values(roleProfiles)) {
  test(`${profile.label}: every permitted navigation destination survives grouping exactly once`, () => {
    const items = navigationForAccess(profile.pages);
    const requestItems = requestNavigationForAccess(profile.pages);
    const showDashboard = profile.pages.includes('Dashboard');
    const showCreateRequisition = can(profile, 'createRequisition');
    const showUserDirectory = profile.pages.includes('Users & Permissions');
    const menu = referenceSidebarMenu({
      role: profile.id,
      items,
      requestItems,
      showDashboard,
      showCreateRequisition,
      showUserDirectory,
    });
    const actual = [
      ...(menu.overview ? [menu.overview] : []),
      ...menu.groups.flatMap((group) => group.items),
    ].map(({ label }) => destinationFor(label));
    const expectedItems =
      profile.id === 'system-admin'
        ? [
            ...items.filter(({ label }) => label !== 'Procurement configuration'),
            ...procurementConfigurationItems,
          ]
        : items;
    const expected = new Set(
      [...expectedItems, ...requestItems].map(({ label }) => destinationFor(label)),
    );
    if (showDashboard) expected.add('Dashboard');
    if (showCreateRequisition) expected.add(CREATE_REQUISITION);
    if (showUserDirectory) expected.add('Users & Permissions');
    assert.deepEqual(new Set(actual), expected);
    assert.equal(actual.length, new Set(actual).size);
    assert.ok(menu.groups.every((group) => group.items.length > 0));
  });
}
