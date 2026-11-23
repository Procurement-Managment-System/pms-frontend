import { expect, test } from '@playwright/test';
import { roleProfiles, type PreviewRoleId } from '../src/access/roleProfiles.ts';
import { pathForPage } from '../src/app/routes/pagePaths.ts';
import { mockApi } from './support/mockApi.ts';

// This sweep visits every page at three widths and takes about 27 minutes, so it is opt-in.
test.skip(!process.env.RESPONSIVE_SMOKE, 'Run with RESPONSIVE_SMOKE=1');

const widths = [360, 768, 1280];
const roles = [
  'department-head', 'budget-holder', 'finance', 'cfo',
  'procurement-officer', 'store-manager', 'supplier', 'board-member',
] as const satisfies readonly PreviewRoleId[];

const departmentHeadPaths = [
  '/department-head', '/department-head/approvals', '/department-head/purchase-requests',
  '/department-head/technical-specifications', '/department-head/reports', '/department-head/help-support',
  '/department-head/profile', '/department-head/notifications', '/department-head/item-categorization',
  '/department-head/drafts', '/department-head/my-requests', '/department-head/create-request',
  '/department-head/new-request', '/budgets', '/budgets/allocation?budgetMetric=allocation',
];

const supplierProfile = {
  id: 1, status: 'ACTIVE', name: 'Supplier', email: '', contact_person: '', phone: '', address: '',
  registration_number: '', tax_id: '', city: '', country: '', postal_code: '', website: '', business_type: '',
};

test.describe.configure({ timeout: 180_000 });

for (const role of roles) {
  const profile = roleProfiles[role];
  const paths = role === 'department-head'
    ? departmentHeadPaths
    : [...new Set(['/', ...profile.pages.map((name) => {
      const path = pathForPage(name);
      if (!path) throw new Error(`No browser address for ${profile.label}: ${name}`);
      return path;
    })])];

  for (const width of widths) {
    test(`${profile.label} at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await mockApi(page, {
        roles: [profile.label],
        overrides: {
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

      for (const path of paths) {
        await test.step(path, async () => {
          errors.length = 0;
          await page.goto(path);
          await expect(page.locator('#workspace-sidebar')).toBeAttached();
          await page.waitForLoadState('networkidle');
          expect.soft(errors, `Uncaught browser error on ${path}`).toEqual([]);
          await expect.soft(page.getByText(/Something went wrong while showing this page/)).toHaveCount(0);
          const layout = await page.evaluate(() => ({
            pageWidth: document.documentElement.scrollWidth,
            viewportWidth: window.innerWidth,
          }));
          expect.soft(layout.pageWidth, `Horizontal overflow on ${path}`).toBeLessThanOrEqual(layout.viewportWidth + 1);
        });
      }
    });
  }
}
