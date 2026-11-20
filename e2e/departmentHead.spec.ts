import { expect, test, type Page } from '@playwright/test';
import { freezeTime, mockApi, setTheme } from './support/mockApi.ts';

/**
 * Screenshot safety net for every Department Head page, including the ones that are not in the
 * sidebar (notifications, help, technical specifications, budget details, request forms).
 * Each page is opened by its address in light and dark theme; the menu is also opened at phone width.
 */

const PAGES = [
  ['overview', '/department-head'],
  ['purchase-requests', '/department-head/purchase-requests'],
  ['approvals', '/department-head/approvals'],
  ['technical-specifications', '/department-head/technical-specifications'],
  ['reports', '/department-head/reports'],
  ['help-support', '/department-head/help-support'],
  ['profile', '/department-head/profile'],
  ['notifications', '/department-head/notifications'],
  ['item-categorization', '/department-head/item-categorization'],
  ['drafts', '/department-head/drafts'],
  ['create-request', '/department-head/create-request'],
  ['new-request', '/department-head/new-request'],
  ['my-requests', '/department-head/my-requests'],
  ['budgets', '/budgets'],
  ['budget-details', '/budgets/allocation?budgetMetric=allocation'],
] as const;

async function open(page: Page, path: string, theme: 'light' | 'dark') {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await freezeTime(page);
  await setTheme(page, theme);
  await mockApi(page, { roles: ['Department Head'] });
  await page.goto(path);
  await expect(page.locator('#workspace-sidebar')).toBeAttached();
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  return errors;
}

async function capture(page: Page, name: string) {
  const file = test.info().outputPath(`${name}.png`);
  await page.screenshot({ path: file, fullPage: true, animations: 'disabled' });
  await test.info().attach(name, { path: file, contentType: 'image/png' });
}

test.describe('department head pages', () => {
  test.use({ viewport: { width: 1440, height: 900 } });
  for (const [name, path] of PAGES) {
    for (const theme of ['light', 'dark'] as const) {
      test(`${name}, ${theme}`, async ({ page }) => {
        const errors = await open(page, path, theme);
        expect(errors).toEqual([]);
        await capture(page, `dh--${name}--${theme}`);
      });
    }
  }
});

test.describe('department head menu on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });
  for (const [name, path] of PAGES.slice(0, 7)) {
    test(`${name}, menu open`, async ({ page }) => {
      const errors = await open(page, path, 'light');
      await page.getByRole('button', { name: 'Open navigation' }).click();
      await expect(page.locator('#workspace-sidebar')).toHaveAttribute('data-mobile-open', 'true');
      expect(errors).toEqual([]);
      await capture(page, `dh--${name}--phone-menu`);
    });
  }
});

test.describe('department head My requests link', () => {
  test.use({ viewport: { width: 1440, height: 900 } });
  const current = (page: Page) => page.locator('#workspace-sidebar [aria-current="page"]');

  for (const [name, path] of [['create requisition', '/department-head?view=create'], ['approvals', '/department-head/approvals'], ['drafts', '/department-head/drafts']] as const) {
    test(`opens the requester list from ${name}`, async ({ page }) => {
      const errors = await open(page, path, 'light');
      await expect(current(page)).not.toHaveText('My requests');
      await page.locator('#workspace-sidebar').getByRole('button', { name: 'My requests' }).click();
      await expect(page).toHaveURL(/\/department-head\/my-requests$/);
      await expect(page.getByRole('heading', { name: 'My Requests', level: 1 })).toBeVisible();
      await expect(current(page)).toHaveText('My requests');
      expect(errors).toEqual([]);
    });
  }

  test('the create requisition form highlights Create requisition', async ({ page }) => {
    await open(page, '/department-head/my-requests', 'light');
    await page.locator('#workspace-sidebar').getByRole('button', { name: 'Create requisition' }).click();
    await expect(current(page)).toHaveText('Create requisition');
  });
});
