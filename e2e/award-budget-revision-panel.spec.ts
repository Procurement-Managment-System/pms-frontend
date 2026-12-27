import { expect, test } from '@playwright/test';
import { mockApi, setTheme } from './support/mockApi.ts';

// Finance's queue of awards above the approved amount must look like the
// other approval panels on the page, in both themes and on a phone.
const award = {
  id: 9, solicitation: 5, reference: 'AWD-0009', requisition: 8, requisition_title: 'Tobias catering services',
  supplier_name: 'Tobias Caterers', approved_amount: '150000.00', budget_revision_amount: '180000.00',
  budget_revision_status: 'PENDING', status: 'DRAFT',
};

for (const { width, theme } of [{ width: 1440, theme: 'dark' }, { width: 1440, theme: 'light' }, { width: 390, theme: 'dark' }]) {
  test(`awards above the approved amount panel at ${width}px (${theme})`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await setTheme(page, theme as 'dark' | 'light');
    await mockApi(page, {
      roles: ['Finance Officer'],
      overrides: { '/api/requisitions/awards/budget-revisions/': [award] },
    });
    await page.route((url) => url.pathname.endsWith('/api/auth/session/') || url.pathname.endsWith('/api/auth/session'), (route) =>
      route.fulfill({ json: { authenticated: true, user: {
        id: '1', email: 'finance@example.test', name: 'Finance Officer', roles: ['Finance Officer'],
        permissions: ['pms.finance.access', 'pms.finance.review'], workspaces: ['finance'],
      } } }));
    await page.goto('/approval-queue');
    const panel = page.getByRole('region', { name: 'Awards above the approved amount' });
    await expect(panel.getByText('AWD-0009 · Tobias Caterers')).toBeVisible();
    await panel.scrollIntoViewIfNeeded();
    await panel.screenshot({ path: test.info().outputPath(`award-panel-${width}-${theme}.png`) });
    const padding = await panel.evaluate((element) => parseFloat(getComputedStyle(element).paddingLeft));
    expect(padding).toBeGreaterThanOrEqual(12);
    await expect(panel.getByRole('button', { name: 'Approve amount' })).toBeInViewport();
  });
}
