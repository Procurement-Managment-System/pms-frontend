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
      await expect(page.getByText('Filtered to: Awaiting you.')).toBeVisible();
      await page.goBack();
      await summary.getByRole('button', { name: /Budget remaining/ }).click();
      await expect(page).toHaveURL(/\/budget-availability$/);
      await expect(page.getByRole('tab', { name: 'Available Budget' })).toHaveAttribute('aria-selected', 'true');
    });

    test('request status adds up and each status opens its own requests', async ({ page }) => {
      await openOverview(page, width);
      // The overview heading renders before its async totals. Wait for the fixture-backed total
      // instead of sampling the status legend while it is still in its loading state.
      await expect(page.locator('.overview-status-ring .overview-chart-centre strong')).toHaveText('6');
      const legend = page.locator('.overview-status-legend');
      const values = (await legend.locator('strong').allTextContents()).map(Number);
      expect(values.reduce((sum, value) => sum + value, 0)).toBe(6);
      await expect(page.locator('.overview-status-ring .overview-chart-centre strong')).toHaveText('6');
      await expectNoSidewaysScroll(page, width);

      await legend.getByRole('button', { name: /^Rejected: 1/ }).click();
      await expect(page).toHaveURL(/\/review-requests\?status=rejected$/);
      const table = page.getByRole('region', { name: 'Budget Holder requests' });
      await expect(table.getByText('Projector bulbs')).toBeVisible();
      await expect(table.getByText('Microscope servicing')).toHaveCount(0);
      await page.getByRole('button', { name: 'Show all requests' }).click();
      await expect(page).toHaveURL(/\/review-requests$/);
      await expect(table.getByText('Microscope servicing')).toBeVisible();
    });

    test('request status says when there are no requests yet', async ({ page }) => {
      await openOverview(page, width, { ...overviewOverrides, '/api/requisitions/review/': { count: 0, next: null, previous: null, results: [] } });
      await expect(page.getByText('No requests yet')).toBeVisible();
    });

    test('spend by department has distinct axis labels and names that do not overlap', async ({ page }) => {
      await openOverview(page, width);
      const chart = page.locator('.bh-spend');
      await expect(chart.getByRole('img', { name: 'Sciences: committed UGX 80,000,000, spent UGX 50,000,000' })).toBeVisible();
      const ticks = await chart.locator('.bh-spend-axis span').allTextContents();
      expect(new Set(ticks).size).toBe(ticks.length);
      await expect(chart.locator('.bh-spend-names > span')).toHaveText([/Sciences/, /Humanities and Social Studies|HSS/, /Information and Communication Technology|ICT/]);
      await expect(chart.getByTitle('Information and Communication Technology', { exact: true })).toBeVisible();
      const boxes = await chart.locator('.bh-spend-names > span').evaluateAll((items) => items.map((item) => {
        const visible = [...item.children].find((child) => getComputedStyle(child).display !== 'none')!;
        const range = document.createRange(); range.selectNodeContents(visible);
        const box = range.getBoundingClientRect();
        return { left: box.left, right: box.right };
      }));
      for (let index = 1; index < boxes.length; index++) expect(boxes[index].left).toBeGreaterThanOrEqual(boxes[index - 1].right);
      const shown = await chart.locator('.bh-spend-names > span').evaluateAll((items) => items.map((item) =>
        [...item.children].filter((child) => getComputedStyle(child).display !== 'none').length));
      expect(shown).toEqual([1, 1, 1]);
      await expectNoSidewaysScroll(page, width);
    });

    test('spend by department says when nothing is spent yet', async ({ page }) => {
      const { budgetOverview } = await import('./support/budgetHolderOverviewFixture.ts');
      const zero = { committed: '0.00', spent: '0.00', pending: '0.00' };
      await openOverview(page, width, {
        ...overviewOverrides,
        '/api/budget-holder/budget-overview/': { ...budgetOverview, ...zero, available: budgetOverview.allocated, departments: budgetOverview.departments.map((row) => ({ ...row, ...zero, available: row.allocated })) },
      });
      await expect(page.getByText('No spending recorded yet')).toBeVisible();
    });

    test('budget utilisation counts committed and spent and keeps each figure on one line', async ({ page }) => {
      await openOverview(page, width);
      await expect(page.getByRole('img', { name: '38.7% Used' })).toBeVisible();
      const values = page.locator('.overview-gauge-values[data-count="3"] > div');
      await expect(values).toHaveText(['UGX 80MSpent', 'UGX 120MCommitted', 'UGX 516.6MAllocated']);
      await expect(values.nth(1)).toHaveAttribute('title', 'Committed: UGX 120,000,000');
      const lines = await values.locator('strong').evaluateAll((items) => items.map((item) => {
        const style = getComputedStyle(item);
        return Math.round(item.getBoundingClientRect().height / parseFloat(style.lineHeight));
      }));
      expect(lines).toEqual([1, 1, 1]);
      await expect(page.locator('.overview-gauge-legend')).toHaveText(/Spent.*Committed, not yet spent/);
      await expectNoSidewaysScroll(page, width);
    });

    test('recent requests show initials, newest first, and the right row actions', async ({ page }) => {
      const { reviewRequests } = await import('./support/budgetHolderOverviewFixture.ts');
      await openOverview(page, width, { '/api/requisitions/review/41/': reviewRequests[0], '/api/requisitions/41/': reviewRequests[0], ...overviewOverrides });
      const table = page.getByRole('region', { name: 'Recent requests' });
      await expect(table.getByRole('button', { name: /^(Microscope servicing|Exam printing paper|Laptop chargers|Lab reagents|Field trip transport)$/ }))
        .toHaveText(['Microscope servicing', 'Exam printing paper', 'Laptop chargers', 'Lab reagents', 'Field trip transport']);
      await expect(table.getByRole('img', { name: 'Amina Nakato' }).first()).toHaveText('AN');
      const titleWidth = await table.getByRole('button', { name: 'Microscope servicing', exact: true }).evaluate((item) => item.getBoundingClientRect().width);
      expect(titleWidth).toBeGreaterThan(80);
      await expectNoSidewaysScroll(page, width);

      await table.getByRole('button', { name: 'Actions for Exam printing paper' }).click();
      await expect(page.getByRole('menuitem')).toHaveText(['View']);
      await page.keyboard.press('Escape');
      await table.getByRole('button', { name: 'Actions for Microscope servicing' }).click();
      await page.getByRole('menuitem', { name: 'View', exact: true }).click();
      await expect(page).toHaveURL(/requestId=41/);
      await expect(page.getByRole('heading', { level: 1, name: /^Requisition/ })).toBeVisible();
      await page.goBack();
      await table.getByRole('button', { name: 'Actions for Microscope servicing' }).click();
      await expect(page.getByRole('menuitem')).toHaveText(['View', 'Review']);
      await page.getByRole('menuitem', { name: 'Review' }).click();
      await expect(page).toHaveURL(/\/approval-queue/);
      await expect(page.getByRole('dialog', { name: 'Request Details' }).getByText('Microscope servicing').first()).toBeVisible();
    });

    test('my tasks lists pending reviews and unread budget alerts', async ({ page }) => {
      await openOverview(page, width);
      const tasks = page.getByRole('list', { name: 'My tasks' });
      await expect(tasks.getByText('High budget usage')).toBeVisible();
      await expect(tasks.getByText('Out of budget')).toHaveCount(0);
      await expectNoSidewaysScroll(page, width);
      await tasks.getByRole('button', { name: /Review 1 pending request/ }).click();
      await expect(page).toHaveURL(/\/review-requests\?status=awaiting$/);
      await page.goBack();
      await page.getByRole('region', { name: 'My Tasks' }).getByRole('button', { name: /View all/ }).click();
      await expect(page).toHaveURL(/\/notifications$/);
    });

    test("my tasks says you're all caught up when nothing is waiting", async ({ page }) => {
      const { reviewRequests } = await import('./support/budgetHolderOverviewFixture.ts');
      const done = reviewRequests.filter((item) => !item.can_review);
      await openOverview(page, width, { ...overviewOverrides, '/api/requisitions/review/': { count: done.length, next: null, previous: null, results: done }, '/api/notifications/': [] });
      await expect(page.getByText("You're all caught up")).toBeVisible();
    });

    test('recent requests and my tasks line up side by side or stack cleanly', async ({ page }) => {
      await openOverview(page, width);
      await expect(page.getByRole('list', { name: 'My tasks' })).toBeVisible();
      const recent = await page.getByRole('region', { name: 'Recent Requests', exact: true }).boundingBox();
      const tasks = await page.getByRole('region', { name: 'My Tasks', exact: true }).boundingBox();
      expect(recent && tasks).toBeTruthy();
      if (width >= 1280) {
        expect(Math.round(tasks!.height)).toBe(Math.round(recent!.height));
        expect(Math.round(tasks!.y)).toBe(Math.round(recent!.y));
      } else {
        expect(tasks!.y).toBeGreaterThanOrEqual(recent!.y + recent!.height);
        expect(Math.round(tasks!.width)).toBe(Math.round(recent!.width));
      }
      const overflow = await page.getByRole('region', { name: 'Recent requests', exact: true }).evaluate((table) => {
        const scroller = table.querySelector('table')?.parentElement;
        return scroller ? scroller.scrollWidth - scroller.clientWidth : 0;
      });
      expect(overflow).toBeLessThanOrEqual(1);
      await expectNoSidewaysScroll(page, width);
    });
  });
}
