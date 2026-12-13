import { expect, test } from '@playwright/test';
import { mockApi } from './support/mockApi.ts';

const totals = {
  allocated: '8200000.00', pending: '400000.00', committed: '1200000.00',
  spent: '2000000.00', available: '4600000.00',
};

for (const width of [360, 768, 1280]) {
  test(`Budget Holder overview shows scoped totals and alerts at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const requests: string[] = [];
    page.on('request', (request) => requests.push(new URL(request.url()).pathname));
    await mockApi(page, {
      roles: ['Budget Holder'],
      overrides: {
        '/api/budget-holder/budget-overview/': {
          ...totals, financial_year: null, available_years: [], currency: 'UGX',
          departments: [{ ...totals, department: { id: 3, code: 'LAB', name: 'Sciences' }, has_budget: true }],
        },
        '/api/notifications/': [{
          id: 1, event: 'budget_exhaustion', title: 'Sciences budget alert', message: 'Reagent budget is close to its limit.',
          related_type: 'configuration.budgetitem', related_id: '3', is_read: false, created_at: '2026-11-20T10:00:00Z',
        }],
      },
    });
    await page.goto('/');
    await expect(page.getByRole('heading', { name: /^Good (morning|afternoon|evening)/ })).toBeVisible();
    const main = page.getByRole('main');
    await expect(main.getByLabel(/^Sciences: committed UGX .*, spent UGX /)).toBeVisible();
    await expect(main.getByText('Sciences budget alert', { exact: true })).toBeVisible();
    await expect(main.getByText(/8,200,000/).first()).toBeVisible();
    expect(requests.some((path) => path.endsWith('/api/budget-holder/budget-overview/'))).toBe(true);
    expect(requests.some((path) => path.endsWith('/api/finance/budget-dashboard/'))).toBe(false);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width + 1);
  });
}
