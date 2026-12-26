import { expect, test } from '@playwright/test';
import { roleProfiles } from '../src/access/roleProfiles.ts';
import { mockApi, freezeTime } from './support/mockApi.ts';

test.describe.configure({ timeout: 90_000 });
const items = [
  {
    id: 1,
    name: 'Adhesive tape',
    code: 'MED-001',
    description: 'Clinic supplies',
    category: 'Medical',
    type: 'goods',
    unit: 'Roll',
    is_active: true,
  },
  {
    id: 2,
    name: 'Cleaning service',
    code: 'SRV-001',
    description: 'School cleaning',
    category: 'Services',
    type: 'services',
    unit: 'Day',
    is_active: true,
  },
];
const overrides = {
  '/api/catalogue/items/': items,
  '/api/requisition-lookups/requester/': {
    campus: 'Buwaate',
    department: 1,
    department_name: 'ICT Dept',
    message: '',
  },
};

for (const profile of Object.values(roleProfiles)) {
  const secondaryPath = profile.id === 'reviewer'
    ? '/reviewer/notifications'
    : profile.id === 'store-manager' ? '/inventory-and-stock' : '/notifications';
  test(`${profile.label} uses the dashboard gutter on its landing page and ${secondaryPath}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await mockApi(page, {
      roles: [profile.id === 'finance' ? 'Finance Officer' : profile.label],
      overrides,
    });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    const main = page.locator('main.workspace-main');
    await expect(main).toBeVisible({ timeout: 45_000 });
    await expect(main).toHaveCSS('padding-left', '24px');
    await expect(main).toHaveCSS('padding-right', '24px');
    await page.goto(secondaryPath, { waitUntil: 'domcontentloaded' });
    await expect(main).toBeVisible({ timeout: 45_000 });
    await expect(main).toHaveCSS('padding-left', '24px');
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(main).toHaveCSS('padding-left', '16px');
    await expect(main).toHaveCSS('padding-right', '16px');
  });
}

test('Requester catalogue cleanup and wider form alignment', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1918, height: 1000 });
    await freezeTime(page, '2026-11-23T09:00:00+03:00');
    await mockApi(page, { roles: ['General User'], overrides });
    await page.goto('/item-categorization', {
      waitUntil: 'domcontentloaded',
    });
    const catalogue = page.locator('.catalogue-selection-page');
    await expect(catalogue).toBeVisible();
    await expect(catalogue.getByText('Adhesive tape', { exact: true })).toBeVisible();
    expect(await catalogue.locator('table :is(th, td)').evaluateAll(cells => cells.filter(cell => getComputedStyle(cell).textAlign !== 'left').length)).toBe(0);
    await expect(catalogue).toHaveCSS('max-width', '1500px');
    for (const name of [
      'Most requested',
      'Goods & services demand',
      'Request trend',
      'Current requisition',
      'Saved requisition drafts',
    ]) {
      await expect(page.getByRole('heading', { name, exact: true })).toHaveCount(0);
    }
    for (const name of ['School / campus', 'Department', 'Date from', 'Date to']) {
      await expect(page.getByLabel(name, { exact: true })).toHaveCount(0);
    }
    const catalogueBox = await catalogue.boundingBox();
    await page.screenshot({
      path: test.info().outputPath('catalogue.png'),
      animations: 'disabled',
    });
    await page.getByRole('button', { name: 'Create new request', exact: true }).click();
    const form = page.locator('.create-requisition-page');
    await expect(form).toBeVisible();
    await expect(form).toHaveCSS('max-width', '1500px');
    const formBox = await form.boundingBox();
    expect(Math.abs(formBox!.x - catalogueBox!.x)).toBeLessThan(1);
    expect(Math.abs(formBox!.width - catalogueBox!.width)).toBeLessThan(1);
    await expect(page.getByLabel('Priority', { exact: true })).toHaveCount(0);
    await expect(page.getByRole('checkbox', { name: /Emergency request/ })).toHaveCount(0);
    const date = page.getByLabel('When do you need this?');
    await date.fill('2026-11-26');
    await expect(page.getByRole('status')).toHaveText('Emergency request');
    await expect(page.getByLabel(/Emergency justification/)).toBeVisible();
    await date.fill('2026-11-27');
    await expect(page.getByRole('status')).toHaveText('Normal request');
    await expect(page.getByLabel(/Emergency justification/)).toHaveCount(0);
    await page.screenshot({
      path: test.info().outputPath('form-desktop.png'),
      animations: 'disabled',
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.locator('main.workspace-main')).toHaveCSS('padding-left', '16px');
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
    ).toBeLessThanOrEqual(1);
    await page.screenshot({
      path: test.info().outputPath('form-mobile.png'),
      animations: 'disabled',
    });
  });
