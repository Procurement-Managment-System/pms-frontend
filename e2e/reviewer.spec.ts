import { expect, test, type Page } from '@playwright/test';
import { freezeTime, mockApi, setTheme } from './support/mockApi.ts';
import { rec, requisitionOverrides, tracking } from './support/requisitionFixture.ts';

/**
 * Screenshot safety net for the Reviewer workspace and assigned request review pages.
 * Each page is opened by its address in light and dark theme; the menu is also opened at phone width.
 */

const PAGES = [
  ['overview', '/reviewer'],
  ['purchase-requests', '/reviewer/purchase-requests'],
  ['approvals', '/reviewer/approvals'],
  ['reports', '/reviewer/reports'],
  ['help-support', '/reviewer/help-support'],
  ['profile', '/reviewer/profile'],
  ['notifications', '/reviewer/notifications'],
] as const;

async function open(page: Page, path: string, theme: 'light' | 'dark', roles = ['Reviewer']) {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await freezeTime(page);
  await setTheme(page, theme);
  await mockApi(page, { roles });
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

test.describe('Reviewer pages', () => {
  test.use({ viewport: { width: 1440, height: 900 } });
  for (const [name, path] of PAGES) {
    for (const theme of ['light', 'dark'] as const) {
      test(`${name}, ${theme}`, async ({ page }) => {
        const errors = await open(page, path, theme);
        expect(errors).toEqual([]);
        await capture(page, `reviewer--${name}--${theme}`);
      });
    }
  }
});

test.describe('Reviewer menu on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });
  for (const [name, path] of PAGES.slice(0, 7)) {
    test(`${name}, menu open`, async ({ page }) => {
      const errors = await open(page, path, 'light');
      await page.getByRole('button', { name: 'Open navigation' }).click();
      await expect(page.locator('#workspace-sidebar')).toHaveAttribute('data-mobile-open', 'true');
      expect(errors).toEqual([]);
      await capture(page, `reviewer--${name}--phone-menu`);
    });
  }
});

test('Reviewer overview shows request data without budget content or budget API calls', async ({ page }) => {
  const budgetRequests: string[] = [];
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname;
    if (/budget|allocation/i.test(path)) budgetRequests.push(path);
  });
  const errors = await open(page, '/reviewer', 'light');

  await expect(page.getByRole('heading', { name: /Good (morning|afternoon|evening), Demo User/ })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Review status' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Overview' })).toHaveCount(0);
  await expect(page.locator('body')).not.toContainText(/budget|allocation|available balance/i);
  expect(budgetRequests).toEqual([]);
  expect(errors).toEqual([]);
});

test('Reviewer reports keep all non-budget request reports and omit budget reports', async ({ page }) => {
  await open(page, '/reviewer/reports', 'light');
  const sidebarText = await page.locator('#workspace-sidebar').textContent();
  expect(sidebarText).toContain('My requests');
  expect(sidebarText).toContain('Drafts');
  expect(sidebarText).toContain('Reports');
  expect(sidebarText).toContain('Contracts');
  expect(sidebarText).not.toMatch(/\bBudgets?\b/i);
  expect(sidebarText).not.toMatch(/purchase orders?/i);

  await page.getByRole('button', { name: 'Generate Report' }).click();
  await expect(page.getByRole('option', { name: 'Requests' })).toBeAttached();
  await expect(page.getByRole('option', { name: 'Procurement Activity' })).toBeAttached();
  await expect(page.getByRole('option', { name: 'Spending' })).toHaveCount(0);
  expect(await page.locator('body').textContent()).not.toMatch(/budget information|allocated budget|budget availability|purchase orders?/i);
});

test('Reviewer routes preserve non-budget modules and deny purchase orders', async ({ page }) => {
  const errors = await open(page, '/reviewer', 'light');
  const paths = [
    '/reviewer/approvals',
    '/reviewer/create-request',
    '/reviewer/my-requests',
    '/reviewer/item-categorization',
    '/reviewer/drafts',
    '/reviewer/contracts',
    '/reviewer/technical-specifications',
    '/reviewer/reports',
    '/reviewer/help-support',
    '/reviewer/profile',
    '/reviewer/notifications',
  ];
  for (const path of paths) {
    await page.goto(path, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#workspace-sidebar')).toBeAttached({ timeout: 45_000 });
    expect(new URL(page.url()).pathname).toBe(path);
  }

  await page.goto('/purchase-orders', { waitUntil: 'domcontentloaded' });
  await page.waitForURL((url) => url.searchParams.get('pageUnavailable') === '1', { timeout: 45_000 });
  await expect(page.getByRole('heading', { name: /Purchase Orders/i })).toHaveCount(0);
  const sidebarText = await page.locator('#workspace-sidebar').textContent();
  expect(sidebarText).not.toMatch(/purchase orders?/i);
  expect(errors).toEqual([]);
});

test('Reviewer sidebar keeps Contracts under Works and omits orders and delivery', async ({ page }) => {
  await open(page, '/reviewer', 'light');
  const sidebar = page.locator('#workspace-sidebar');
  await expect(sidebar.getByRole('button', { name: 'Orders & delivery' })).toHaveCount(0);
  await expect(sidebar.getByRole('button', { name: 'Purchase Orders' })).toHaveCount(0);
  await expect(sidebar.getByRole('button', { name: 'Delivery Tracking' })).toHaveCount(0);
  const works = sidebar.getByRole('button', { name: 'Works' });
  if ((await works.getAttribute('aria-expanded')) !== 'true') await works.click();
  const contracts = sidebar.getByRole('button', { name: 'Contracts' });
  await expect(contracts).toBeVisible();
  await contracts.click();
  await expect(page).toHaveURL(/\/reviewer\/contracts$/);
});

test.describe('contract comments column', () => {
  for (const [role, path] of [
    ['Reviewer', '/reviewer/contracts?commentsPreview=1'],
    ['CFO', '/contracts?commentsPreview=1'],
  ] as const) {
    test(`${role} sees one Comments column without sample contract rows`, async ({ page }) => {
      const errors = await open(page, path, 'light', [role]);
      await expect(page.locator('table thead th')).toHaveText([
        'Contract', 'Supplier', 'Value', 'End date', 'Next milestone', 'Status', 'Comments',
      ]);
      await expect(page.getByText(/CT-2026-/)).toHaveCount(0);
      await expect(page.getByText('No contracts match your search or selected status.')).toBeVisible();
      expect(errors).toEqual([]);
      await capture(page, `contract-comments-preview-${role.toLowerCase()}`);
    });
  }
});

test.describe('declining a requisition', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('asks for a reason, confirms, sends it and shows the request as declined', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await freezeTime(page);
    await setTheme(page, 'light');
    await mockApi(page, { roles: ['Reviewer'], overrides: requisitionOverrides });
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

    await page.goto('/reviewer/approvals');
    await page.getByRole('button', { name: /^View PR-1042/ }).click();
    await expect(page.getByRole('heading', { name: 'Requisition – REQ-1042' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Approval Workflow' })).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Notes & Activity' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Budget Information' })).toHaveCount(0);

    await page.getByRole('button', { name: 'Decline', exact: true }).click();
    const dialog = page.getByRole('alertdialog');
    await expect(dialog.getByRole('button', { name: 'Continue' })).toBeDisabled();
    await dialog.getByLabel('Reason for declining').fill('The request does not meet the current requirements.');
    await dialog.getByRole('button', { name: 'Continue' }).click();
    await expect(dialog.getByRole('heading', { name: 'Decline REQ-1042?' })).toBeVisible();
    expect(sent).toEqual([]);
    await dialog.getByRole('button', { name: 'Decline requisition' }).click();

    await expect(page.getByText('Requisition declined. The requester has been notified.')).toBeVisible();
    expect(sent).toEqual([{ reason: 'The request does not meet the current requirements.' }]);
    await expect(page.getByRole('button', { name: 'Decline', exact: true })).toHaveCount(0);
    expect(errors).toEqual([]);
  });
});
