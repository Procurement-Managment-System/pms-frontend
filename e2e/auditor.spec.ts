import { expect, test, type Page } from '@playwright/test';
import { auditorOverrides } from './support/auditorFixture.ts';
import { freezeTime, mockApi, setTheme } from './support/mockApi.ts';

/**
 * Internal Auditor workspace: Activity, Requests and Issues. The API is answered with illustrative
 * fixtures (support/auditorFixture.ts) that follow docs/auditor-api-contract.md. Every screen is
 * checked for script errors and sideways scrolling, and a screenshot is attached to the report.
 */

async function openAuditor(page: Page, path: string, theme: 'light' | 'dark' = 'light') {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await freezeTime(page, '2026-11-24T11:00:00+03:00');
  await setTheme(page, theme);
  await mockApi(page, {
    roles: ['Internal Auditor'],
    name: 'Grace Atim',
    overrides: auditorOverrides,
  });
  await page.goto(path);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  return errors;
}

async function checkScreen(page: Page, errors: string[], name: string) {
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  expect(errors, `${name}: no script errors`).toEqual([]);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect.soft(overflow, `${name}: no sideways scrolling`).toBeLessThanOrEqual(1);
  const file = test.info().outputPath(`${name}.png`);
  await page.screenshot({ path: file, animations: 'disabled', fullPage: true });
  await test.info().attach(name, { path: file, contentType: 'image/png' });
}

test.use({ viewport: { width: 1440, height: 900 } });
// The first dev-server compile can take longer than 30s.
test.describe.configure({ timeout: 120_000 });

test('the auditor lands on Activity with three menu items', async ({ page }) => {
  const errors = await openAuditor(page, '/');
  await expect(page.getByRole('heading', { level: 1, name: 'Activity' })).toBeVisible();
  await expect(page.getByText('Who did what, and when.')).toBeVisible();
  await expect(page.getByText('Read-only').first()).toBeVisible();
  const nav = page.getByRole('navigation').first();
  for (const label of ['Activity', 'Requests', 'Issues']) {
    await expect(nav.getByRole('button', { name: label, exact: true })).toBeVisible();
  }
  // Read-only role: no request creation in the shared top bar.
  await expect(page.getByRole('button', { name: 'Create new request' })).toHaveCount(0);
  await checkScreen(page, errors, '01-activity');
});

test('Activity filters by role and opens an event with Raise issue first', async ({ page }) => {
  const errors = await openAuditor(page, '/audit-activity');
  const roles = page.getByRole('group', { name: 'Show activity of' });
  await expect(roles.getByRole('button', { name: /^All/ })).toHaveAttribute('aria-pressed', 'true');
  await roles.getByRole('button', { name: /^Budget holders/ }).click();
  await expect(roles.getByRole('button', { name: /^Budget holders/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await roles.getByText('More').click();
  await expect(roles.getByRole('button', { name: /Board members/ })).toBeVisible();
  await roles.getByRole('button', { name: /^CFO/ }).click();
  await expect(roles.getByText('CFO').first()).toBeVisible();

  await page
    .getByRole('cell', { name: /PO-2026-0118/ })
    .first()
    .click();
  const drawer = page.getByRole('dialog');
  await expect(drawer.getByRole('button', { name: 'Raise issue' })).toBeVisible();
  await expect(drawer.getByText('Who', { exact: true })).toBeVisible();
  await expect(drawer.getByText('Changes')).toBeVisible();
  await checkScreen(page, errors, '02-activity-event');
});

test('Activity keeps working before the server has roles on events', async ({ page }) => {
  const errors = await openAuditor(page, '/audit-activity');
  await page.route(
    (url) => url.pathname.includes('/api/audit-logs/role-counts/'),
    (route) => route.fulfill({ status: 404, json: { detail: 'Not found.' } }),
  );
  // Open the page again so it loads with the route above (a refresh now asks to sign in again).
  await page.goto(page.url());
  await expect(page.getByRole('heading', { level: 1, name: 'Activity' })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Show activity of' })).toHaveCount(0);
  await expect(page.getByRole('cell', { name: /PAY-0560/ }).first()).toBeVisible();
  await checkScreen(page, errors, '03-activity-without-roles');
});

test('Requests opens a read-only request with its history, files, links and open issue', async ({
  page,
}) => {
  const errors = await openAuditor(page, '/audit-requests');
  await expect(page.getByRole('heading', { level: 1, name: 'Requests' })).toBeVisible();
  await expect(page.getByPlaceholder(/Search REQ, RFQ/)).toBeVisible();
  await checkScreen(page, errors, '04-requests');

  await page.getByRole('cell', { name: 'REQ-1042' }).click();
  await expect(page).toHaveURL(/request=1042/);
  await expect(page.getByRole('heading', { level: 1, name: /REQ-1042/ })).toBeVisible();
  await expect(page.getByText('Locked')).toBeVisible();
  await expect(page.getByText(/ISS-0005 · Quotation attached after approval/)).toBeVisible();
  await page.getByRole('button', { name: /^Files/ }).click();
  await expect(page.getByText('quotation.png')).toBeVisible();
  await page.getByRole('button', { name: /^Links/ }).click();
  await expect(page.getByText('RFQ-0041')).toBeVisible();
  await expect(page.getByText('PO-2026-0118')).toBeVisible();
  await checkScreen(page, errors, '05-request');

  await page.getByRole('button', { name: 'Raise issue' }).first().click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: 'Raise issue' })).toBeVisible();
  for (const label of ['Title', 'Finding', 'Recommendation', 'Due']) {
    await expect(dialog.getByRole('textbox', { name: label, exact: true })).toBeVisible();
  }
  await expect(dialog.getByRole('combobox', { name: 'Owner', exact: true })).toBeVisible();
  await dialog.getByRole('radio', { name: /Critical/ }).click();
  await expect(dialog.getByText('Critical alerts the CFO and board.')).toBeVisible();
  await expect(dialog.getByText('Add files')).toBeVisible();
  await checkScreen(page, errors, '06-raise-issue');
});

test('Issues lists replies to review and opens an issue with its reply and timeline', async ({
  page,
}) => {
  const errors = await openAuditor(page, '/audit-issues');
  await expect(page.getByRole('heading', { level: 1, name: 'Issues' })).toBeVisible();
  for (const label of ['To review', 'Awaiting reply', 'Closed']) {
    await expect(page.getByRole('button', { name: new RegExp(label) }).first()).toBeVisible();
  }
  await expect(page.getByText('Split purchase below tender limit')).toBeVisible();
  await expect(page.getByText('Replied').first()).toBeVisible();
  await checkScreen(page, errors, '07-issues');

  await page.getByText('Quotation attached after approval').click();
  await expect(page).toHaveURL(/issue=5/);
  await expect(page.getByRole('heading', { level: 1, name: /ISS-0005/ })).toBeVisible();
  for (const heading of ['Finding', 'Recommendation', 'Evidence', 'Reply', 'Timeline']) {
    await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible();
  }
  await expect(page.getByText(/Approvers have been reminded/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Follow up' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Close', exact: true })).toBeVisible();
  await checkScreen(page, errors, '08-issue');
});

test('auditor screens in dark mode', async ({ page }) => {
  const errors = await openAuditor(page, '/audit-issues?issue=5', 'dark');
  await expect(page.getByRole('heading', { level: 1, name: /ISS-0005/ })).toBeVisible();
  await checkScreen(page, errors, '09-issue-dark');
});
