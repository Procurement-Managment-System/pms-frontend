import { expect, test, type Page } from '@playwright/test';
import { freezeTime, mockApi, setTheme } from './support/mockApi.ts';
import { rec, requisitionOverrides, tracking } from './support/requisitionFixture.ts';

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
  await page.goto(path, { waitUntil: 'domcontentloaded' });
  // Shared workspace chunks can mount slowly while the E2E suite starts routes in parallel.
  await expect(page.locator('#workspace-sidebar')).toBeAttached({ timeout: 45_000 });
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
  const clickRequesterLink = async (page: Page, name: string) => {
    const sidebar = page.locator('#workspace-sidebar');
    const link = sidebar.getByRole('button', { name, exact: true }).and(sidebar.locator('.nav-item'));
    if (!(await link.isVisible())) {
      await sidebar.getByRole('button', { name: 'My requests', exact: true }).and(sidebar.locator('.nav-group-toggle')).click();
    }
    await link.click();
  };

  for (const [name, path] of [['create requisition', '/department-head?view=create'], ['approvals', '/department-head/approvals'], ['drafts', '/department-head/drafts']] as const) {
    test(`opens the requester list from ${name}`, async ({ page }) => {
      const errors = await open(page, path, 'light');
      await expect(current(page)).not.toHaveText('My requests');
      await clickRequesterLink(page, 'My requests');
      await expect(page).toHaveURL(/\/department-head\/my-requests$/);
      await expect(page.getByRole('heading', { name: 'My Requests', level: 1 })).toBeVisible();
      await expect(current(page)).toHaveText('My requests');
      expect(errors).toEqual([]);
    });
  }

  test('the create requisition form highlights Create requisition', async ({ page }) => {
    await open(page, '/department-head/my-requests', 'light');
    await clickRequesterLink(page, 'Create requisition');
    await expect(current(page)).toHaveText('Create requisition');
  });
});

test.describe('declining a requisition', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('asks for a reason, confirms, sends it and shows the request as declined', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await freezeTime(page);
    await setTheme(page, 'light');
    await mockApi(page, { roles: ['Department Head'], overrides: requisitionOverrides });
    const sent: unknown[] = [];
    let declined: Record<string, unknown> | null = null;
    // Answers registered later win: after the decline, the request and its tracking read as rejected.
    await page.route((url) => /\/api\/requisitions\/(review\/)?1042\/$/.test(url.pathname), (route) =>
      declined && route.request().method() === 'GET' ? route.fulfill({ json: declined }) : route.fallback());
    await page.route((url) => url.pathname.endsWith('/api/requisitions/1042/tracking/'), (route) =>
      declined ? route.fulfill({ json: { ...tracking, status: 'REJECTED', status_display: 'Rejected' } }) : route.fallback());
    await page.route((url) => url.pathname.endsWith('/api/requisitions/1042/reject/'), (route) => {
      const body = route.request().postDataJSON() as { reason: string };
      sent.push(body);
      declined = { ...rec, status: 'REJECTED', status_display: 'Rejected', can_review: false, rejection_reason: body.reason };
      return route.fulfill({ json: declined });
    });

    await page.goto('/department-head/approvals');
    await page.getByRole('button', { name: /^View PR-1042/ }).click();
    await expect(page.getByRole('heading', { name: 'Requisition – REQ-1042' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Approval Workflow' })).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Notes & Activity' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Budget Information' })).toBeVisible();

    await page.getByRole('button', { name: 'Decline', exact: true }).click();
    const dialog = page.getByRole('alertdialog');
    await expect(dialog.getByRole('button', { name: 'Continue' })).toBeDisabled();
    await dialog.getByLabel('Reason for declining').fill('Budget for this term is fully committed.');
    await dialog.getByRole('button', { name: 'Continue' }).click();
    await expect(dialog.getByRole('heading', { name: 'Decline REQ-1042?' })).toBeVisible();
    expect(sent).toEqual([]);
    await dialog.getByRole('button', { name: 'Decline requisition' }).click();

    await expect(page.getByText('Requisition declined. The requester has been notified.')).toBeVisible();
    expect(sent).toEqual([{ reason: 'Budget for this term is fully committed.' }]);
    await expect(page.getByRole('button', { name: 'Decline', exact: true })).toHaveCount(0);
    expect(errors).toEqual([]);
  });
});
