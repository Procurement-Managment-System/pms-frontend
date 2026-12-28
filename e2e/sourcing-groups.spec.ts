import { expect, test } from '@playwright/test';
import { mockApi } from './support/mockApi.ts';

const items = [
  { id: 11, requisition_id: 1, reference: 'REQ-0001', name: 'Exercise books', category: 'Classroom', details: 'A4, 96 pages, ruled', unit: 'Each', quantity: 500, school: 'Kibuli Nursery', department: 'Teaching', required_date: '2026-12-11' },
  { id: 12, requisition_id: 1, reference: 'REQ-0001', name: 'Ballpoint pens', category: 'Classroom', details: 'Blue ink, medium tip', unit: 'Each', quantity: 1000, school: 'Kibuli Nursery', department: 'Teaching', required_date: null },
  { id: 13, requisition_id: 2, reference: 'REQ-0002', name: 'Cleaning service', category: 'Services', details: 'Classrooms', unit: 'Day', quantity: 5, school: 'Kibuli Nursery', department: 'Operations', required_date: null },
];

for (const dark of [false, true]) {
  test(`RFQ file preparation, item transfer and downloads in ${dark ? 'dark' : 'light'} mode`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await mockApi(page, { roles: ['Procurement Officer'], overrides: {
      '/api/requisitions/quotation-files/items/': items,
      '/api/requisitions/quotation-files/': [],
      '/api/requisitions/solicitations/': [],
      '/api/requisitions/': [],
    } });
    let generated: unknown;
    await page.route('**/api/requisitions/quotation-files/', async (route) => {
      if (route.request().method() !== 'POST') return route.fallback();
      const payload = route.request().postDataJSON();
      generated = payload;
      return route.fulfill({ status: 201, json: {
        id: 1, reference: 'GH/RFQ/2026/0001', title: payload.title, created_at: '2026-11-26T09:00:00Z',
        content: { schools: [{ name: 'Kibuli Nursery', address: 'Kibuli Hill Road', phone: '0414000000' }],
          items: items.filter((item) => payload.items.includes(item.id)), issued_on: '2026-11-26',
          required_delivery_date: payload.required_delivery_date, instructions: payload.instructions },
      } });
    });
    await page.route('**/api/requisitions/quotation-files/1/download/**', (route) => route.fulfill({
      contentType: 'application/octet-stream', body: Buffer.from('Browser download fixture'),
    }));
    await page.goto('/sourcing-and-rfqs');
    await expect(page.getByRole('button', { name: 'Classroom (2)' })).toBeVisible();
    if (dark) await page.evaluate(() => document.documentElement.classList.add('dark'));
    await page.getByLabel('Add item to RFQ group').selectOption('13');
    await page.getByRole('button', { name: 'Remove Ballpoint pens from group' }).click();
    await expect(page.getByRole('button', { name: 'Services (0)' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Ungrouped (1)' })).toBeVisible();
    await page.getByRole('button', { name: 'Prepare RFQ', exact: true }).click();
    await expect(page.getByLabel('Required delivery date')).toHaveValue('2026-12-11');
    await page.getByRole('button', { name: 'Generate RFQ', exact: true }).click();
    const preview = page.getByRole('dialog', { name: 'Request for quotation' });
    await expect(preview).toBeVisible();
    expect(generated).toEqual({
      title: 'Classroom RFQ',
      kind: 'RFQ',
      items: [11, 13],
      required_delivery_date: '2026-12-11',
      instructions: '',
      delivery_place: '',
    });
    await expect(preview.getByRole('cell').filter({ hasText: 'Exercise books' })).toBeVisible();
    await expect(preview.getByRole('row').filter({ hasText: 'Ballpoint pens' })).toHaveCount(0);
    await expect(preview.getByRole('columnheader')).toHaveText(['No.', 'Item / specification', 'UOM', 'Qty']);
    await expect(preview.getByText('Unit cost', { exact: true })).toHaveCount(0);
    await page.screenshot({ path: test.info().outputPath(`rfq-file-${dark ? 'dark' : 'light'}.png`), fullPage: true });
    for (const [label, extension] of [['Download Excel', 'xlsx'], ['Download Word', 'docx']] as const) {
      const promise = page.waitForEvent('download');
      await preview.getByRole('button', { name: label }).click();
      expect((await promise).suggestedFilename()).toBe(`RFQ-000001.${extension}`);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(preview).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
}
