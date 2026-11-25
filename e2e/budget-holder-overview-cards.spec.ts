import { expect, test, type Page } from '@playwright/test';
import { mockApi } from './support/mockApi.ts';
import { overviewOverrides } from './support/budgetHolderOverviewFixture.ts';

const widths = [360, 768, 1280];

async function openOverview(page: Page, width: number, overrides: Record<string, unknown> = overviewOverrides) {
  await page.setViewportSize({ width, height: 1000 });
  await mockApi(page, { roles: ['Budget Holder'], overrides });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Overview', exact: true })).toBeVisible();
}

async function expectNoSidewaysScroll(page: Page, width: number) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width + 1);
}

for (const width of widths) {
  test.describe(`Budget Holder overview cards at ${width}px`, () => {
    test('summary cards share one height and open the right pages', async ({ page }) => {
      await openOverview(page, width);
      const summary = page.getByRole('region', { name: 'Dashboard summary' });
      const cards = summary.locator(':scope > article');
      await expect(cards).toHaveCount(4);
      await expect(summary.getByText('UGX 316,600,000')).toBeVisible();
      const heights = await cards.evaluateAll((items) => items.map((item) => Math.round(item.getBoundingClientRect().height)));
      expect(new Set(heights).size, `heights ${heights.join(', ')}`).toBe(1);
      for (const helper of ['Awaiting your review', 'This financial year', 'Approved, not yet spent', 'Available to commit']) {
        await expect(summary.getByText(helper)).toBeVisible();
      }
      await expectNoSidewaysScroll(page, width);

      await summary.getByRole('button', { name: /Pending approvals/ }).click();
      await expect(page).toHaveURL(/\/review-requests\?status=awaiting$/);
      await expect(page.getByText('Showing awaiting you requests.')).toBeVisible();
      await page.goBack();
      await summary.getByRole('button', { name: /Budget remaining/ }).click();
      await expect(page).toHaveURL(/\/budget-availability$/);
      await expect(page.getByRole('tab', { name: 'Available Budget' })).toHaveAttribute('aria-selected', 'true');
    });
  });
}
