import { expect, test } from '@playwright/test';
import { mockApi } from './support/mockApi.ts';

/*
 * The Finance overview shares its cards, charts and gauge with the Budget Holder overview.
 * The screenshots were taken before the Budget Holder card work, so they prove Finance is unchanged.
 * They were updated once, only to round the Budget Utilisation percentage to one decimal place.
 */
const budgetDashboard = {
  calculation_basis: 'Spent against allocated budget.',
  financial_years: [], campuses: [], departments: [],
  summary: { allocated: '516600000.00', committed: '120000000.00', spent: '80000000.00', remaining: '316600000.00' },
  monthly_spend: [],
  department_budgets: [
    { id: 3, name: 'Sciences', campus: 'Main', allocated: '400000000.00', committed: '100000000.00', spent: '50000000.00', remaining: '250000000.00' },
    { id: 4, name: 'Humanities and Social Studies', campus: 'Main', allocated: '116600000.00', committed: '20000000.00', spent: '30000000.00', remaining: '66600000.00' },
  ],
};
const payment = (id: number, status: string) => ({
  id, requisition: id, amount: '1000000.00', payment_status: status, confirmed_by: 1, confirmed_at: '2026-11-20T09:00:00Z',
});

for (const width of [360, 768, 1280]) {
  test(`Finance overview is unchanged at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1100 });
    await mockApi(page, {
      roles: ['Finance Officer'],
      overrides: {
        '/api/finance/budget-dashboard/': budgetDashboard,
        '/api/finance/payments/': { count: 2, next: null, previous: null, results: [payment(1, 'PAID'), payment(2, 'UNPAID')] },
        '/api/finance/review/': { count: 0, next: null, previous: null, results: [] },
      },
    });
    await page.goto('/');
    const summary = page.getByRole('region', { name: 'Dashboard summary' });
    await expect(summary.getByText('Budget Remaining')).toBeVisible();
    await expect(summary.getByText('UGX 316,600,000')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Spend by department', exact: true })).toBeVisible();
    // Utilisation is 80,000,000 / 516,600,000 = 15.4858…%, shown to one decimal place.
    const gauge = page.getByRole('img', { name: '15.5% Utilized' });
    await expect(gauge).toBeVisible();
    await expect(gauge).toContainText('15.5%');
    await expect(page.locator('.shared-overview')).toHaveScreenshot(`finance-overview-${width}.png`, { animations: 'disabled' });
  });
}
