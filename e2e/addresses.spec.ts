import { expect, test, type Page } from '@playwright/test';
import { freezeTime, mockApi, setTheme } from './support/mockApi.ts';

/**
 * Phase 3b: every page has its own web address, and every address that existed before keeps
 * working. Uses the backend stand-in, so no live API is needed.
 */

async function open(page: Page, path: string, roles: string[]) {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.setViewportSize({ width: 1440, height: 900 });
  await freezeTime(page);
  await setTheme(page, 'light');
  await mockApi(page, { roles });
  page.setDefaultNavigationTimeout(90_000);
  await page.goto(path);
  await expect(page.getByText('Checking your PMS session...')).toHaveCount(0);
  return errors;
}

const sidebar = (page: Page) => page.locator('aside').first();
const selected = (page: Page) => sidebar(page).locator('.nav-item.selected');
const pathOf = (page: Page) => new URL(page.url()).pathname;

/** Clicks a sidebar link, first opening the fold-out group it sits in if needed. */
async function clickSidebar(page: Page, name: string) {
  const link = sidebar(page).getByRole('button', { name, exact: true }).and(sidebar(page).locator('.nav-item'));
  const toggles = sidebar(page).locator('button[aria-expanded="false"]');
  for (let i = 0; !(await link.isVisible()) && i < 5 && (await toggles.count()) > 0; i += 1) {
    await toggles.first().click();
    // Give the group a moment to open before checking again.
    await link.waitFor({ state: 'visible', timeout: 2_000 }).catch(() => {});
  }
  await link.click();
}

test.describe('every page has its own address', () => {
  test.describe.configure({ timeout: 60_000 });

  test('refresh keeps an active session on the selected page', async ({ page }) => {
    test.setTimeout(120_000);
    const errors = await open(page, '/', ['General User']);
    const logoutRequests: string[] = [];
    page.on('request', (request) => {
      if (new URL(request.url()).pathname.endsWith('/auth/logout/')) logoutRequests.push(request.url());
    });
    await clickSidebar(page, 'Item Categorization');
    await expect(page).toHaveURL(/\/item-categorization$/);

    await page.reload();
    await expect(page).toHaveURL(/\/item-categorization$/);
    await expect(selected(page)).toHaveText(/Item Categorization/);
    await expect(page.getByLabel('Email address or username')).toHaveCount(0);
    expect(logoutRequests).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('a page address opens that page directly (shareable link)', async ({ page }) => {
    const errors = await open(page, '/requests', ['General User']);
    await expect(selected(page)).toHaveText(/My requests/i);
    expect(pathOf(page)).toBe('/requests');
    expect(errors).toEqual([]);
  });

  test('Back and Forward move between pages and update the address', async ({ page }) => {
    await open(page, '/', ['General User']);
    await clickSidebar(page, 'Item Categorization');
    await expect(page).toHaveURL(/\/item-categorization$/);
    await clickSidebar(page, 'My requests');
    await expect(page).toHaveURL(/\/requests$/);

    await page.goBack();
    await expect(page).toHaveURL(/\/item-categorization$/);
    await expect(selected(page)).toHaveText(/Item Categorization/);
    await page.goForward();
    await expect(page).toHaveURL(/\/requests$/);
    await expect(selected(page)).toHaveText(/My requests/i);
  });

  test('clicking the page you are on does not add a history entry', async ({ page }) => {
    await open(page, '/', ['General User']);
    await clickSidebar(page, 'Item Categorization');
    const length = await page.evaluate(() => history.length);
    await clickSidebar(page, 'Item Categorization');
    expect(await page.evaluate(() => history.length)).toBe(length);
  });

  test("another role's page address shows the landing page and corrects the address", async ({
    page,
  }) => {
    const errors = await open(page, '/payments', ['General User']);
    await expect(page).toHaveURL('/');
    await expect(selected(page)).toHaveText(/Dashboard/);
    expect(errors).toEqual([]);
  });

  test('an unknown address shows the landing page and explains the fallback', async ({ page }) => {
    await open(page, '/no-such-page', ['Procurement Officer']);
    await expect(page).toHaveURL('/?pageUnavailable=1');
    await expect(page.getByRole('status').filter({ hasText: 'This page is not available for your role.' }))
      .toBeVisible({ timeout: 30_000 });
    await expect(selected(page)).toHaveText('Dashboard');
  });

  test('the address ignores letter case and a trailing slash', async ({ page }) => {
    await open(page, '/Item-Categorization/', ['General User']);
    await expect(selected(page)).toHaveText(/Item Categorization/);
  });
});

test.describe('addresses from before Phase 3 keep working', () => {
  test('/drafts opens My Drafts', async ({ page }) => {
    const errors = await open(page, '/drafts', ['General User']);
    await expect(selected(page)).toHaveText(/drafts/i);
    expect(pathOf(page)).toBe('/drafts');
    expect(errors).toEqual([]);
  });

  test('/requisitions/new opens the new requisition page', async ({ page }) => {
    const errors = await open(page, '/requisitions/new', ['General User']);
    await expect(page.getByRole('heading').first()).toBeVisible();
    expect(pathOf(page)).toBe('/requisitions/new');
    expect(errors).toEqual([]);
  });

  test('/requisitions/:id/edit opens the requisition editor', async ({ page }) => {
    const errors = await open(page, '/requisitions/42/edit', ['General User']);
    await expect(page.getByRole('heading').first()).toBeVisible();
    expect(pathOf(page)).toBe('/requisitions/42/edit');
    expect(errors).toEqual([]);
  });

  test('?requestId= opens Requests on any address', async ({ page }) => {
    const errors = await open(page, '/?requestId=42', ['General User']);
    await expect(selected(page)).toHaveText(/My requests/i);
    expect(new URL(page.url()).searchParams.get('requestId')).toBe('42');
    expect(errors).toEqual([]);
  });

  test('?deliveryRequisitionId= opens Requests', async ({ page }) => {
    await open(page, '/?deliveryRequisitionId=7', ['General User']);
    await expect(selected(page)).toHaveText(/My requests/i);
    expect(new URL(page.url()).searchParams.get('deliveryRequisitionId')).toBe('7');
  });

  for (const path of [
    '/external-approval/abc123',
    '/committee-evaluation/abc123',
    '/?supplierOnboarding',
  ]) {
    test(`public link ${path} opens without signing in`, async ({ page }) => {
      const errors = await open(page, path, []);
      await expect(page.getByLabel('Email address or username')).toHaveCount(0);
      expect(`${pathOf(page)}${new URL(page.url()).search}`).toBe(path);
      expect(errors).toEqual([]);
    });
  }

  test('a supplier invitation link opens supplier sign-in', async ({ page }) => {
    const errors = await open(page, '/?supplierInvitation=abc123', []);
    await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
    await expect(page.getByLabel('Supplier email address or username')).toBeVisible();
    expect(`${pathOf(page)}${new URL(page.url()).search}`).toBe('/?supplierInvitation=abc123');
    expect(errors).toEqual([]);
  });

  for (const path of [
    '/reviewer/approvals',
    '/reviewer/purchase-requests',
    '/reviewer/drafts',
  ]) {
    test(`Reviewer address ${path} keeps working`, async ({ page }) => {
      const errors = await open(page, path, ['Reviewer']);
      await expect(page.getByRole('heading').first()).toBeVisible();
      expect(pathOf(page)).toBe(path);
      expect(errors).toEqual([]);
    });
  }
});

for (const [role, denied] of [
  ['Reviewer', '/payments'],
  ['Reviewer', '/budgets'],
  ['Reviewer', '/budgets/allocation'],
  ['Reviewer', '/budget-availability'],
  ['Budget Holder', '/audit-trail'],
  ['Finance', '/receive-goods'],
  ['CFO', '/supplier-management'],
  ['Procurement Manager', '/financial-coding'],
  ['Supplier', '/requisitions/42/edit'],
  ['Supplier', '/invoices-and-payments'],
  ['Store Manager', '/payments'],
]) {
  test(`${role} falls back to home on a restricted deep link (${denied})`, async ({ page }) => {
    test.setTimeout(90_000);
    await open(page, denied, [role]);
    await expect(page).toHaveURL(/\/\?pageUnavailable=1$/);
    await expect(page.getByText('This page is not available for your role.', { exact: true }))
      .toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole('heading').first()).toBeVisible();
  });
}

test('an external approver can read and scroll the public decision page', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 550 });
  await setTheme(page, 'dark');
  await mockApi(page, {
    roles: [],
    overrides: {
      '/api/procurement/external-approvals/demo/': {
        approver_name: 'Demo Approver',
        expires_at: '2099-12-20T12:00:00Z',
        is_used: false,
        is_expired: false,
        requisition: { id: 42, title: 'Science Lab Supplies', status: 'SUBMITTED' },
      },
    },
  });
  await page.goto('/external-approval/demo');
  const main = page.getByRole('main');
  await expect(main).toHaveCSS('background-color', 'rgb(244, 247, 245)');
  await expect(main).toHaveCSS('color', 'rgb(0, 0, 0)');
  await expect(page.getByRole('heading', { name: 'Science Lab Supplies' })).toBeVisible();
  const approve = page.getByRole('button', { name: 'Approve requisition' });
  await approve.scrollIntoViewIfNeeded();
  await expect(approve).toBeInViewport();
});

test('Board approvals stay open when invitation data is incomplete', async ({ page }) => {
  await mockApi(page, {
    roles: ['Board Member'],
    overrides: {
      '/api/evaluations/board/my-invitations/': { invited_only: true },
      '/api/evaluations/board/requisitions-for-review/': { results: [], next: null },
      '/api/evaluations/board/my-decisions/': { results: [], next: null },
    },
  });
  const response = page.waitForResponse((item) => item.url().includes('/board/my-invitations/'));
  await page.goto('/board-approvals');
  expect((await response).ok()).toBe(true);
  await expect(page).toHaveURL(/\/board-approvals$/);
  await expect(page.getByRole('heading', { name: 'Board approvals', exact: true })).toBeVisible();
  await expect(page.getByRole('region', { name: 'My assigned requests' })
    .getByText('No requests in this view.', { exact: true })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Board invitation' })).toHaveCount(0);
});

test('Board reports load without requesting administrator activity', async ({ page }) => {
  const adminRequests: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/api/admin/dashboard/summary/')) adminRequests.push(request.url());
  });
  await mockApi(page, { roles: ['Board Member'] });
  await page.goto('/reports');
  await expect(page.getByRole('combobox', { name: 'Report type' })).toBeDisabled();
  await expect(page.locator('select[aria-label="Report type"] option')).toHaveText('No report types available');
  await expect(page.getByRole('heading', { name: 'Report history' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'System activity' })).toHaveCount(0);
  expect(adminRequests).toEqual([]);
});
