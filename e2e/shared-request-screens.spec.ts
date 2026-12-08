import { expect, test } from '@playwright/test';
import { roleProfiles } from '../src/access/roleProfiles.ts';
import { mockApi } from './support/mockApi.ts';

test.describe.configure({ timeout: 120_000 });
for (const profile of Object.values(roleProfiles).filter((profile) =>
  profile.capabilities.includes('createRequisition'),
)) {
  test(`${profile.label} uses the shared requisition screens at its permitted entry points`, async ({
    page,
  }) => {
    const department = profile.id === 'department-head';
    await mockApi(page, { roles: [profile.id === 'finance' ? 'Finance Officer' : profile.label] });
    await page.setViewportSize({ width: 1440, height: 900 });
    const sessionResponse = page.waitForResponse((response) => {
      const pathname = new URL(response.url()).pathname.replace(/^\/backend/, '');
      return pathname.startsWith('/api/auth/session');
    });
    await page.goto(department ? '/department-head/create-request' : '/requisitions/new', {
      waitUntil: 'domcontentloaded',
    });
    await sessionResponse;
    await expect(page.locator('.create-requisition-page')).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole('navigation', { name: 'Request steps' })).toBeVisible();
    await expect(page.getByLabel('When do you need this?')).toBeVisible({ timeout: 20_000 });
    if (profile.pages.includes('Item Categorization')) {
      await page.goto(
        department ? '/department-head/item-categorization' : '/item-categorization',
        { waitUntil: 'domcontentloaded' },
      );
      await expect(page.locator('.catalogue-selection-page')).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Current requisition' })).toHaveCount(0);
    }
    if (profile.pages.includes('Requests')) {
      await page.goto(department ? '/department-head/my-requests' : '/requests', {
        waitUntil: 'domcontentloaded',
      });
      const panel = page.locator('.list-table-panel');
      await expect(panel).toBeVisible();
      await expect(panel.getByRole('combobox', { name: 'Filter by status' })).toBeVisible();
      await expect(panel.getByRole('combobox', { name: 'Filter by department' })).toHaveCount(0);
      if (profile.id === 'finance')
        await expect(page.getByRole('columnheader', { name: 'Estimated Cost' })).toBeVisible();
    }
    // Procurement's My Drafts is a separate sourcing/RFQ workflow, not requisition drafts.
    if (profile.pages.includes('My Drafts') && profile.id !== 'procurement-officer') {
      await page.goto(department ? '/department-head/drafts' : '/drafts', {
        waitUntil: 'domcontentloaded',
      });
      await expect(page.locator('.drafts-list-page .list-table-panel')).toBeVisible();
      await expect(page.getByRole('combobox', { name: 'Filter by urgency' })).toBeVisible();
      await expect(page.locator('.drafts-stats, .drafts-calendar')).toHaveCount(0);
    }
  });
}
