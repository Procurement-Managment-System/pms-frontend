import { expect, test } from '@playwright/test';
import { mockApi, freezeTime, setTheme } from './support/mockApi.ts';

test.describe.configure({ timeout: 90_000 });
const file = {
  id: 5,
  original_name: 'Clinic supplies.png',
  file: '',
  download_url: '/api/requisitions/my/1048/attachments/5/file/',
};
const record = {
  id: 1048,
  title: 'Medical supplies',
  requester_name: 'Alex Lawrence',
  campus: 'GreenHill Academy',
  department_name: 'Health Department',
  department: 7,
  status: 'SUBMITTED',
  can_review: true,
  can_return: true,
  can_approve: true,
  is_emergency: false,
  request_type: 'goods',
  request_type_display: 'Goods',
  submitted_at: '2026-11-23T08:00:00Z',
  created_at: '2026-11-23T08:00:00Z',
  updated_at: '2026-11-23T08:00:00Z',
  required_date: '2026-12-10',
  estimated_total: 500000,
  justification: 'Replenish essential supplies for the school clinic.',
  comments: 'An internal activity note that must not be shown.',
  items: [
    {
      id: 1,
      catalogue_item_name: 'Adhesive tape',
      notes: 'Medical-grade, 2.5 cm',
      quantity: 10,
      unit_price: '15000',
      line_total: '150000',
    },
    {
      id: 2,
      catalogue_item_name: 'Blood lancets',
      notes: 'Sterile, single-use',
      quantity: 5,
      unit_price: '20000',
      line_total: '100000',
    },
    {
      id: 3,
      catalogue_item_name: 'Medical gloves',
      notes: 'Powder-free, medium',
      quantity: 10,
      unit_price: '25000',
      line_total: '250000',
    },
  ],
  attachments: [file],
  department_budget: { allocated: '8000000', available: '7000000' },
};
const stages = [
  {
    id: 1,
    name: 'Department Head',
    role: 'Department Head',
    order: 1,
    state: 'completed',
    acted_at: '2026-11-23T08:30:00Z',
  },
  { id: 2, name: 'Finance', role: 'Finance', order: 2, state: 'current', acted_at: null },
  { id: 3, name: 'Procurement', role: 'Procurement', order: 3, state: 'upcoming', acted_at: null },
];
const tracking = {
  id: 1048,
  status: 'SUBMITTED',
  current_level: 2,
  current_level_name: 'Finance',
  needs_changes: false,
  reviews: [],
  approval_stages: stages,
};
const overrides = {
  '/api/requisitions/my/1048/attachments/': [file],
  '/api/requisitions/my/1048/': record,
  '/api/requisitions/1048/tracking/': tracking,
  '/api/requisitions/1048/': record,
  '/api/requisitions/my/': [record],
};

test('Requester draft details opens Edit request from the top heading', async ({ page }) => {
  const draft = { ...record, status: 'DRAFT', can_edit: true, submitted_at: null, attachments: [] };
  await mockApi(page, { roles: ['General User'], overrides: {
    ...overrides,
    '/api/requisitions/my/1048/': draft,
    '/api/requisitions/my/1048/attachments/': [],
    '/api/requisitions/1048/': draft,
    '/api/requisition-lookups/requester/': { campus: record.campus, department: '7', department_name: record.department_name, message: '' },
  } });
  await page.goto('/requests?requestId=1048', { waitUntil: 'domcontentloaded' });
  const heading = page.locator('.requester-requisition-details > header');
  await expect(heading.getByRole('button', { name: 'Edit request' })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole('button', { name: 'Edit request' })).toHaveCount(1);
  await heading.getByRole('button', { name: 'Edit request' }).click();
  await expect(page).toHaveURL(/\/requisitions\/1048\/edit/);
  await expect(page.getByLabel('Requisition title')).toHaveValue('Medical supplies');
});

for (const department of [false, true]) {
  for (const dark of [false, true]) {
    test(`${department ? 'Department Head personal' : 'Requester'} details ${dark ? 'dark' : 'light'} layout and document actions`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 1536, height: 1120 });
      await freezeTime(page, '2026-11-23T09:00:00+03:00');
      if (dark) await setTheme(page, 'dark');
      await mockApi(page, { roles: [department ? 'Department Head' : 'General User'], overrides });
      await page.route('**/api/requisitions/my/1048/attachments/5/file/', (route) =>
        route.fulfill({
          contentType: 'image/png',
          headers: { 'Content-Disposition': 'attachment; filename="Clinic supplies.png"' },
          body: Buffer.from(
            'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aRfoAAAAASUVORK5CYII=',
            'base64',
          ),
        }),
      );
      await page.goto(department ? '/department-head/requests/1048' : '/requests?requestId=1048', {
        waitUntil: 'domcontentloaded',
      });
      const details = page.locator('.requester-requisition-details');
      await expect(details).toBeVisible({ timeout: 20_000 });
      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
      await expect(page.getByRole('heading', { name: 'Approval progress' })).toBeVisible();
      await expect(page.getByText('Currently in Finance')).toBeVisible();
      await expect(page.getByText('UGX 500,000').first()).toBeVisible();
      for (const heading of ['Notes & Activity', 'Budget Information', 'Item budget details'])
        await expect(page.getByRole('heading', { name: heading })).toHaveCount(0);
      for (const action of ['Approve', 'Decline', 'Request Changes', 'Add Note'])
        await expect(page.getByRole('button', { name: action, exact: true })).toHaveCount(0);
      const preview = page.getByRole('button', { name: 'Preview Clinic supplies.png' });
      await expect(preview).toBeVisible();
      await preview.click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await page.getByRole('button', { name: 'Close preview' }).click();
      const download = page.waitForEvent('download');
      await page.getByRole('button', { name: 'Download Clinic supplies.png' }).click();
      expect((await download).suggestedFilename()).toBe('Clinic supplies.png');
      await page.screenshot({
        path: test.info().outputPath('details-desktop.png'),
        animations: 'disabled',
      });
      await page.setViewportSize({ width: 390, height: 844 });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
      ).toBeLessThanOrEqual(1);
      await expect(page.locator('main.workspace-main')).toHaveCSS('padding-left', '16px');
      await page.screenshot({
        path: test.info().outputPath('details-mobile.png'),
        animations: 'disabled',
      });
      await details.getByRole('button', { name: 'My requests', exact: true }).click();
      await expect(page.locator('.request-list-page')).toBeVisible();
    });
  }
}
