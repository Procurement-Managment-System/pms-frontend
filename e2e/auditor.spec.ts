import { expect, test, type Page } from '@playwright/test';
import { auditorOverrides } from './support/auditorFixture.ts';
import { freezeTime, mockApi, setTheme } from './support/mockApi.ts';

/**
 * Internal Auditor workspace. These tests answer the API with illustrative fixtures
 * (support/auditorFixture.ts): `audit/overview/` and `/api/reports/` exactly as the backend returns
 * them today, and the routes still waiting for the backend as docs/auditor-api-contract.md
 * describes them. Every screen is checked for script errors and sideways scrolling,
 * and a screenshot is attached to the report.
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

async function checkOverviewCardOutlines(page: Page) {
  const overview = page.getByRole('region', { name: 'Audit overview', exact: true });
  const rows = overview.locator(':scope > .auditor-grid');
  const cards = rows.locator(':scope > .card');
  await expect(cards).toHaveCount(8);
  for (const card of await cards.all()) {
    await expect(card).toHaveCSS('border-top-style', 'solid');
    await expect(card).toHaveCSS('border-top-width', '1px');
    await expect(card).not.toHaveCSS('border-top-color', 'rgba(0, 0, 0, 0)');
    await expect(card).toHaveCSS('padding-inline-start', '20px');
  }
  await expect(rows.first()).toHaveCSS('gap', '20px');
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
  // The workspace scrolls inside <main>, so grow the window to the content before capturing.
  const size = page.viewportSize() ?? { width: 1440, height: 900 };
  const height = await page.evaluate(
    () =>
      (document.querySelector('main')?.scrollHeight ?? 0) +
      (document.querySelector('header')?.clientHeight ?? 0),
  );
  await page.setViewportSize({
    width: size.width,
    height: Math.min(Math.max(height, size.height), 4000),
  });
  await page.waitForTimeout(300);
  const file = test.info().outputPath(`${name}.png`);
  await page.screenshot({ path: file, animations: 'disabled' });
  await test.info().attach(name, { path: file, contentType: 'image/png' });
  await page.setViewportSize(size);
}

test.use({ viewport: { width: 1440, height: 900 } });
// Full-page screenshots of long pages, plus the first dev-server compile, need more than 30s.
test.describe.configure({ timeout: 120_000 });

test('overview shows procurement, approvals, attention items, payments and the audit trail', async ({
  page,
}) => {
  const errors = await openAuditor(page, '/');
  await expect(page.getByRole('heading', { level: 1, name: 'Audit overview' })).toBeVisible();
  await expect(page.getByText('Records are read-only').first()).toBeVisible();
  await expect(page.getByText('1,684')).toBeVisible();
  await expect(page.getByText('206 awaiting approval')).toBeVisible();
  await expect(page.getByText('Returned for revision').first()).toBeVisible();
  await expect(page.getByRole('cell', { name: /Lab reagents/ }).first()).toBeVisible();
  await expect(page.getByText('Emergency requests')).toBeVisible();
  await expect(page.getByRole('cell', { name: /PAY-0548/ })).toBeVisible();
  // No audit plan: it is not part of the auditor's scope.
  await expect(page.getByText('Audit plan')).toHaveCount(0);
  // Read-only role: no request creation in the shared top bar.
  await expect(page.getByRole('button', { name: 'Create new request' })).toHaveCount(0);
  await checkOverviewCardOutlines(page);
  await checkScreen(page, errors, '01-overview');
});

test('procurement records list opens a record with its approval history', async ({ page }) => {
  const errors = await openAuditor(page, '/procurement-records');
  await expect(page.getByRole('heading', { level: 1, name: 'Procurement records' })).toBeVisible();
  await expect(page.getByText('Showing 1–8 of 1,684')).toBeVisible();
  await checkScreen(page, errors, '02-procurement-records');

  await page.getByRole('button', { name: 'View REQ-1048' }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Requisition – REQ-1048' }),
  ).toBeVisible();
  await expect(page).toHaveURL(/record=requisition-1048/);
  await page.getByRole('button', { name: /Approval history/ }).click();
  await expect(page.getByText('No comment recorded')).toBeVisible();
  await expect(page.getByText('23h 28m')).toBeVisible();
  await checkScreen(page, errors, '03-record-approval-history');

  await page.getByRole('button', { name: /^Checks/ }).click();
  await expect(page.getByText('Three quotations obtained')).toBeVisible();
  await expect(page.getByText('3 of 6 checks need attention')).toBeVisible();
  await checkScreen(page, errors, '04-record-checks');

  await page.getByRole('button', { name: 'Financial', exact: true }).click();
  await expect(page.getByText('Paid above receipt').first()).toBeVisible();
  await expect(page.getByText('Financial postings')).toHaveCount(0);
  await checkScreen(page, errors, '04-record-financial');

  await page.getByRole('button', { name: /^Documents/ }).click();
  await expect(page.getByText('Third quotation')).toBeVisible();
  await expect(page.getByText('Missing')).toBeVisible();
  await checkScreen(page, errors, '05-record-documents');

  // Back returns to the list; the record leaves the address.
  await page.getByRole('button', { name: 'Procurement records' }).first().click();
  await expect(page.getByRole('heading', { level: 1, name: 'Procurement records' })).toBeVisible();
  await expect(page).not.toHaveURL(/record=/);
});

test('a shared record link reopens the record and tab', async ({ page }) => {
  const errors = await openAuditor(
    page,
    '/procurement-records?record=requisition-1048&tab=financial',
  );
  await expect(
    page.getByRole('heading', { level: 1, name: 'Requisition – REQ-1048' }),
  ).toBeVisible();
  await expect(page.getByText('Three-way match')).toBeVisible();
  expect(errors).toEqual([]);
});

test('audit trail shows field changes for the selected event', async ({ page }) => {
  const errors = await openAuditor(page, '/audit-trail');
  await expect(page.getByText('18,402 events')).toBeVisible();
  await page.getByRole('row', { name: /PO-2026-0118/ }).click();
  await expect(page.getByText('Event details')).toBeVisible();
  await expect(page.getByRole('cell', { name: '475000', exact: true })).toBeVisible();
  await checkScreen(page, errors, '07-audit-trail');
});

test('financial records match orders, receipts, invoices and payments', async ({ page }) => {
  const errors = await openAuditor(page, '/financial-records');
  await expect(page.getByText('Invoice above order')).toBeVisible();
  await expect(page.getByText('486 orders · 9 with variances')).toBeVisible();
  await checkScreen(page, errors, '08-financial-records');
});

test('exceptions list and the flag exception dialog', async ({ page }) => {
  const errors = await openAuditor(page, '/audit-exceptions');
  await expect(page.getByText('Price changed after approval')).toBeVisible();
  await checkScreen(page, errors, '09-exceptions');
  await page.getByRole('button', { name: 'Flag exception' }).first().click();
  const dialog = page.getByRole('dialog', { name: 'Flag exception' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText('Response requested from')).toHaveCount(0);
  // Required fields are checked before anything is sent.
  await dialog.getByRole('button', { name: 'Flag exception' }).click();
  await expect(dialog.getByText('Choose the procurement record.')).toBeVisible();
  await dialog.getByRole('searchbox').fill('REQ-1048');
  await dialog.getByRole('option', { name: /REQ-1048/ }).click();
  await dialog.getByLabel('Exception type').selectOption('paid_above_receipt');
  await dialog
    .getByLabel('What did you find?')
    .fill('Invoice INV-7781 bills 10 pairs of medical gloves but GRN-0322 records 9 received.');
  await page.waitForTimeout(300);
  const file = test.info().outputPath('10-flag-exception.png');
  await page.screenshot({ path: file, animations: 'disabled' });
  await test.info().attach('10-flag-exception', { path: file, contentType: 'image/png' });
  expect(errors).toEqual([]);
});

test('findings register and the record finding form', async ({ page }) => {
  const errors = await openAuditor(page, '/audit-findings');
  await expect(page.getByText('Fewer than three quotations obtained')).toBeVisible();
  await checkScreen(page, errors, '11-findings');
  await page.getByRole('button', { name: 'Record finding' }).first().click();
  await expect(page.getByRole('heading', { level: 1, name: 'Record finding' })).toBeVisible();
  await page.getByRole('button', { name: 'Issue finding' }).click();
  await expect(page.getByText('Enter a short title.')).toBeVisible();
  await expect(page.getByText('Choose the responsible manager.')).toBeVisible();
  await checkScreen(page, errors, '12-record-finding');
});

test('audit reports use the shared reports module', async ({ page }) => {
  const errors = await openAuditor(page, '/audit-reports');
  await expect(page.getByRole('cell', { name: /Procurement activity/ }).first()).toBeVisible();
  await expect(page.getByRole('cell', { name: 'Joan Achieng' })).toBeVisible();
  // Department reports belong to Department Heads.
  await expect(page.getByRole('button', { name: /Department spending/ })).toHaveCount(0);
  await page.getByRole('button', { name: /^Finance payments/ }).click();
  await expect(page.getByRole('heading', { name: 'Finance payments' })).toBeVisible();
  await checkScreen(page, errors, '13-audit-reports');
});

for (const theme of ['light', 'dark'] as const) {
  test(`audit report selections stay readable in ${theme} mode`, async ({ page }) => {
    await openAuditor(page, '/audit-reports', theme);

    const selected = page.getByRole('button', { name: /^Finance payments/ });
    await selected.click();
    await expect(selected).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('heading', { name: 'Finance payments' })).toBeVisible();

    const colors = await selected.evaluate((card) => {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 1;
      const context = canvas.getContext('2d', { willReadFrequently: true })!;
      const luminance = (color: string) => {
        context.clearRect(0, 0, 1, 1);
        context.fillStyle = color;
        context.fillRect(0, 0, 1, 1);
        const [r, g, b] = Array.from(context.getImageData(0, 0, 1, 1).data)
          .slice(0, 3)
          .map((channel) => {
            const value = channel / 255;
            return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
          });
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      const cardFill = luminance(getComputedStyle(card).backgroundColor);
      const sidebar = document.querySelector('.reference-sidebar [aria-current="page"]')!;
      const sidebarFill = luminance(getComputedStyle(sidebar).backgroundColor);
      const contrast = (element: Element, fill: number) => {
        const ink = luminance(getComputedStyle(element).color);
        return (Math.max(fill, ink) + 0.05) / (Math.min(fill, ink) + 0.05);
      };

      return {
        cardFill,
        sidebarFill,
        heading: contrast(card.querySelector('strong')!, cardFill),
        description: contrast(card.querySelector('small')!, cardFill),
        sidebar: contrast(sidebar, sidebarFill),
      };
    });

    for (const fill of [colors.cardFill, colors.sidebarFill]) {
      if (theme === 'dark') {
        expect(fill).toBeLessThan(0.15);
      } else {
        expect(fill).toBeGreaterThan(0.75);
      }
    }
    for (const ratio of [colors.heading, colors.description, colors.sidebar]) {
      expect(ratio).toBeGreaterThanOrEqual(4.5);
    }
  });
}

test('without auditor routes the screens say audit access is not available yet', async ({
  page,
}) => {
  await freezeTime(page);
  await mockApi(page, { roles: ['Internal Auditor'] });
  await page.route(
    // Backend addresses only: /src/api/audit/ is the app's own source.
    (url) =>
      url.pathname.startsWith('/api/audit/') || url.pathname.startsWith('/backend/api/audit/'),
    (route) => route.fulfill({ status: 404, json: { detail: 'Not found.' } }),
  );
  await page.goto('/');
  await expect(
    page.getByText(/Audit access to the audit overview is not available yet/),
  ).toBeVisible();
  await expect(page.getByText('1,684')).toHaveCount(0);
  await page.goto('/procurement-records');
  await expect(
    page.getByText(/Audit access to procurement records is not available yet/),
  ).toBeVisible();
});

test('overview fits a phone and renders in dark theme', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const errors = await openAuditor(page, '/', 'dark');
  await checkOverviewCardOutlines(page);
  await checkScreen(page, errors, '14-overview-phone-dark');
});
