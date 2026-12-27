import { expect, test } from '@playwright/test';
import { mockApi, freezeTime, setTheme } from './support/mockApi.ts';

test.describe.configure({ timeout: 90_000 });
const titles = [
  'Medical supplies',
  'Staff transport',
  'Office equipment',
  'Protective clothing',
  'First aid restock',
  'Lab maintenance',
  'Classroom chairs',
  'Printer toner',
];
const requests = titles.map((title, index) => ({
  id: index + 1,
  title,
  department_name: index % 2 ? 'ICT' : 'Health',
  request_type: 'goods',
  request_type_display: 'Goods',
  status: [
    'SUBMITTED',
    'APPROVED',
    'DELIVERED',
    'RETURNED',
    'SUBMITTED',
    'APPROVED',
    'REJECTED',
    'SUBMITTED',
  ][index],
  is_emergency: index === 4,
  created_at: '2026-11-20T08:00:00Z',
  updated_at: '2026-11-23T08:00:00Z',
  items: [{ id: 1, catalogue_item_name: 'Supplies', quantity: index + 1 }],
}));
const drafts = Array.from({ length: 21 }, (_, index) => ({
  ...requests[index % requests.length],
  id: index + 101,
  title: `${index === 20 ? 'Lab maintenance' : index === 0 ? 'Medical supplies' : index === 1 ? 'Staff transport' : `Procurement draft ${index + 1}`} draft`,
  status: 'DRAFT',
  is_emergency: index % 2 === 0,
  created_at: '2026-11-19T08:00:00Z',
  updated_at: '2026-11-19T08:00:00Z',
}));
const overrides = { '/api/requisitions/my/': [...requests, ...drafts] };

test('Requester shared list design and narrow layouts', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await freezeTime(page, '2026-11-23T09:00:00+03:00');
    await mockApi(page, { roles: ['General User'], overrides });
    await page.goto('/requests', {
      waitUntil: 'domcontentloaded',
    });
    const panel = page.locator('.list-table-panel');
    await expect(panel).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    await expect(page.getByText('Medical supplies', { exact: true })).toBeVisible();
    expect(await panel.locator('table :is(th, td)').evaluateAll(cells => cells.map(cell => getComputedStyle(cell).textAlign))).toEqual(expect.arrayContaining(['left']));
    expect(await panel.locator('table :is(th, td)').evaluateAll(cells => cells.filter(cell => getComputedStyle(cell).textAlign !== 'left').length)).toBe(0);
    await expect(page.locator('.request-list-metrics > article')).toHaveCount(4);
    await expect(page.locator('.requests-insight-grid, .requests-filter-panel')).toHaveCount(0);
    await expect(panel.getByRole('combobox', { name: 'Filter by department' })).toHaveCount(0);
    await panel.getByRole('combobox', { name: 'Filter by status' }).selectOption('Approved');
    await expect(page.getByText('Staff transport', { exact: true })).toBeVisible();
    await expect(page.getByText('Medical supplies', { exact: true })).toHaveCount(0);
    await panel.getByRole('combobox', { name: 'Filter by status' }).selectOption('All statuses');
    await page.screenshot({
      path: test.info().outputPath('requests-desktop.png'),
      animations: 'disabled',
    });
    await page.setViewportSize({ width: 390, height: 844 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
    ).toBeLessThanOrEqual(1);
    await expect(page.locator('main.workspace-main')).toHaveCSS('padding-left', '16px');
    await page.screenshot({
      path: test.info().outputPath('requests-mobile.png'),
      animations: 'disabled',
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/drafts', {
      waitUntil: 'domcontentloaded',
    });
    await expect(panel).toBeVisible();
    await expect(page.getByRole('heading', { level: 1, name: 'My drafts' })).toHaveCount(1);
    await expect(page.getByText('Medical supplies draft', { exact: true })).toBeVisible();
    expect(await panel.locator('table :is(th, td)').evaluateAll(cells => cells.filter(cell => getComputedStyle(cell).textAlign !== 'left').length)).toBe(0);
    await expect(page.locator('.drafts-stats, .drafts-calendar, .drafts-filter-card')).toHaveCount(
      0,
    );
    await page.getByRole('combobox', { name: 'Filter by urgency' }).selectOption('emergency');
    await expect(page.getByText('Showing 1–11 of 11')).toBeVisible();
    await expect(page.getByText('Staff transport draft', { exact: true })).toHaveCount(0);
    await page.getByRole('combobox', { name: 'Filter by urgency' }).selectOption('all');
    await page.getByRole('button', { name: 'Next page' }).click();
    await expect(page.getByText('Lab maintenance draft', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Previous page' }).click();
    await page.screenshot({
      path: test.info().outputPath('drafts-desktop.png'),
      animations: 'disabled',
    });
    await page.setViewportSize({ width: 390, height: 844 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
    ).toBeLessThanOrEqual(1);
    await expect(page.getByRole('combobox', { name: 'Filter by urgency' })).toBeVisible();
    await page.screenshot({
      path: test.info().outputPath('drafts-mobile.png'),
      animations: 'disabled',
    });
  });

test('Requester list panels support dark mode and border-only editable filters', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await setTheme(page, 'dark');
    await mockApi(page, { roles: ['General User'], overrides });
    for (const path of ['/requests', '/drafts']) {
      await page.goto(path, { waitUntil: 'domcontentloaded' });
      const panel = page.locator('.list-table-panel');
      await expect(panel).toBeVisible({ timeout: 20_000 });
      const expectedTitle = path === '/drafts' ? 'Medical supplies draft' : 'Medical supplies';
      await expect(panel.getByText(expectedTitle, { exact: true })).toBeVisible();
      await expect(panel.getByRole('searchbox')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
      await expect(panel.getByRole('combobox').first()).toHaveCSS(
        'background-color',
        'rgba(0, 0, 0, 0)',
      );
      const tiles = page.locator('.request-list-metrics > article');
      if (await tiles.count()) {
        const backgrounds = await tiles.evaluateAll((nodes) =>
          nodes.map((node) => getComputedStyle(node).backgroundColor),
        );
        // Consistent semantic colored cards; labels and icons retain their status meaning.
        expect(new Set(backgrounds).size).toBe(4);
        const icons = await tiles.locator('.dashboard-metric-card__icon').evaluateAll((nodes) =>
          nodes.map((node) => getComputedStyle(node).backgroundColor),
        );
        expect(icons.every(color => color !== "rgba(0, 0, 0, 0)")).toBe(true);
      }
      await page.screenshot({
        path: test.info().outputPath(`${path.slice(1)}-dark.png`),
        animations: 'disabled',
      });
    }
  });
