import { expect, test } from '@playwright/test';
import { mockApi } from './support/mockApi.ts';

const order = {
  id: 62, requisition: 31, reference: 'PO-000062', title: 'Microscope servicing',
  supplier_name: 'Laboratory Supplies', total: '275000.00', currency: 'UGX',
  status: 'DISPATCHED', receiving_status: 'NOT_RECEIVED', expected_delivery_date: '2026-11-25',
};

for (const width of [360, 768, 1280]) {
  test(`Budget Holder opens a dispatched order at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await mockApi(page, {
      roles: ['Budget Holder'],
      overrides: {
        '/api/budget-holder/purchase-orders/62/': {
          ...order, lines: [{ name: 'Microscope service', details: 'Annual calibration', quantity: 1, unit: 'job', unit_price: '275000.00', total: '275000.00' }],
          delivery_address: 'Science Building', terms: 'Pay on delivery', dispatched_at: '2026-11-23T09:00:00Z',
        },
        '/api/budget-holder/purchase-orders/': { count: 1, next: null, previous: null, results: [order] },
      },
    });
    await page.goto('/purchase-orders');
    await page.getByRole('button', { name: `View ${order.reference}` }).click();
    const detail = page.getByRole('dialog', { name: order.reference });
    await expect(detail.getByText('Science Building')).toBeVisible();
    await expect(detail.getByText('Microscope service', { exact: true })).toBeVisible();
    await expect(detail.getByRole('button', { name: /dispatch|edit|approve/i })).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width + 1);
  });
}
