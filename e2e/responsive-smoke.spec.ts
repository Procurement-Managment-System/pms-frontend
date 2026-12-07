import { expect, test } from '@playwright/test';
import { roleProfiles } from '../src/access/roleProfiles.ts';
import { pathForPage } from '../src/app/routes/pagePaths.ts';
import { auditorOverrides } from './support/auditorFixture.ts';
import { mockApi } from './support/mockApi.ts';

test('admin budget digits stay together at phone, tablet and desktop widths', async ({ page }) => {
  await mockApi(page, {
    roles: [roleProfiles['system-admin'].label],
    overrides: {
      '/api/configuration/workspace': {
        schools: [],
        changes: [],
        records: {},
        users: [],
        approval_levels: [],
        notification_events: [],
        audit: [],
        financial_year: { id: 1, name: '2026' },
        summary: { organisational_units: 3, allocation: '554077000', drafts: 0, pending_review: 1 },
      },
    },
  });
  await page.goto('/dashboard');
  const amount = page
    .locator('.dashboard-metric-card')
    .filter({ hasText: 'Budget allocation' })
    .locator('strong');
  await expect(amount).toContainText('554,077,000');
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  for (const width of [320, 360, 768, 1024, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 768 });
    const fits = await amount.evaluate((element) => {
      const digits = element.firstChild!;
      const text = digits.textContent!;
      const range = document.createRange();
      range.setStart(digits, text.indexOf('554,077,000'));
      range.setEnd(digits, text.length);
      const card = element.closest('article')!.getBoundingClientRect();
      const bounds = range.getBoundingClientRect();
      return (
        range.getClientRects().length === 1 &&
        bounds.left >= card.left &&
        bounds.right <= card.right
      );
    });
    expect(fits, `Budget amount fits at ${width}px`).toBe(true);
  }
});

const widths = [360, 768, 1280];

const departmentHeadPaths = [
  '/department-head',
  '/department-head/approvals',
  '/department-head/purchase-requests',
  '/department-head/technical-specifications',
  '/department-head/reports',
  '/department-head/help-support',
  '/department-head/profile',
  '/department-head/notifications',
  '/department-head/item-categorization',
  '/department-head/drafts',
  '/department-head/my-requests',
  '/department-head/create-request',
  '/department-head/new-request',
  '/budgets',
  '/budgets/allocation?budgetMetric=allocation',
];

const supplierProfile = {
  id: 1,
  status: 'ACTIVE',
  name: 'Supplier',
  email: '',
  contact_person: '',
  phone: '',
  address: '',
  registration_number: '',
  tax_id: '',
  city: '',
  country: '',
  postal_code: '',
  website: '',
  business_type: '',
};

test.describe('role route sweep', () => {
  test.skip(!process.env.RESPONSIVE_SMOKE, 'Run with RESPONSIVE_SMOKE=1');
  test.describe.configure({ timeout: 300_000 });
  for (const profile of Object.values(roleProfiles)) {
    const role = profile.id;
    const paths =
      role === 'department-head'
        ? departmentHeadPaths
        : [
            ...new Set([
              '/',
              ...profile.pages.map((name) => {
                const path = pathForPage(name);
                if (!path) throw new Error(`No browser address for ${profile.label}: ${name}`);
                return path;
              }),
            ]),
          ];

    for (const width of widths) {
      test(`${profile.label} at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await mockApi(page, {
          roles: [profile.label],
          overrides: {
            ...(role === 'internal-auditor' ? auditorOverrides : {}),
            '/api/evaluations/board/my-invitations/': { invited_only: false, invitations: [] },
            '/api/suppliers/me/documents/': [],
            '/api/suppliers/me/rfqs/': [],
            '/api/suppliers/me/quotations/': [],
            '/api/suppliers/me/awards/': [],
            '/api/suppliers/me/purchase-orders/': [],
            '/api/suppliers/me/': supplierProfile,
          },
        });
        const errors: string[] = [];
        page.on('pageerror', (error) => errors.push(error.message));
        page.on('console', (message) => {
          if (message.type() === 'error' && message.text().startsWith('Screen failed to render:')) {
            errors.push(message.text());
          }
        });

        for (const path of paths) {
          await test.step(path, async () => {
            errors.length = 0;
            // A landing-page redirect can leave the next address already open.
            // Chromium reports navigation to that same address as a reload.
            await page.goto('about:blank');
            await page.goto(path);
            await expect(page.locator('#workspace-sidebar')).toBeAttached();
            await page.waitForLoadState('networkidle');
            expect.soft(errors, `Uncaught browser error on ${path}`).toEqual([]);
            expect
              .soft(
                await page.getByText(/Something went wrong while showing this page/).count(),
                `Page error on ${path}`,
              )
              .toBe(0);
            const layout = await page.evaluate(() => ({
              pageWidth: document.documentElement.scrollWidth,
              viewportWidth: window.innerWidth,
            }));
            expect
              .soft(layout.pageWidth, `Horizontal overflow on ${path}`)
              .toBeLessThanOrEqual(layout.viewportWidth + 1);
            const mainOverflow = await page
              .locator('main')
              .first()
              .evaluate((main) => main.scrollWidth - main.clientWidth);
            expect.soft(mainOverflow, `Workspace content clips on ${path}`).toBeLessThanOrEqual(1);
          });
        }
      });
    }
  }
});
