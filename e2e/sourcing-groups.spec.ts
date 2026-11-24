import { expect, test } from '@playwright/test';
import { mockApi } from './support/mockApi.ts';

const requests = [
  { id: 1, title: 'Soap', category: 'Cleaning', status: 'APPROVED', department_name: 'Operations' },
  { id: 2, title: 'Brooms', category: 'Cleaning', status: 'APPROVED', department_name: 'Operations' },
  { id: 3, title: 'Books', category: 'Stationery', status: 'APPROVED', department_name: 'Teaching' },
].map((request) => ({ ...request, sourcing_status: 'NOT_ASSIGNED', estimated_total: '2000',
  items: [{ id: request.id, catalogue_item: request.id, catalogue_item_name: request.title, quantity: 2, unit: 'Each', unit_price: null }],
}));

for (const kind of ['RFQ', 'RFP'] as const) {
  test(`${kind} starts with the edited category group and checks the backend estimate`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await mockApi(page, { roles: ['Procurement Officer'], overrides: {
      '/api/requisitions/solicitations/options/': { minimum_suppliers: 3 },
      '/api/requisitions/solicitations/': [],
      '/api/requisitions/': requests,
      '/api/procurement-rules/': [{ id: 1, name: 'Standard sourcing', is_active: true,
        procurement_method: kind.toLowerCase(), min_amount: '0', max_amount: '1000000', minimum_quotes: 3 }],
    } });
    await page.goto('/sourcing-and-rfqs');
    await expect(page.getByRole('button', { name: 'Cleaning (2)' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Ready to convert' })).toHaveCount(0);
    await page.getByLabel('Add request to group').selectOption('3');
    await expect(page.getByRole('button', { name: 'Stationery (0)' })).toBeVisible();
    await page.getByRole('button', { name: 'Remove REQ-0002 from group' }).click();
    await expect(page.getByRole('button', { name: 'Ungrouped (1)' })).toBeVisible();
    await page.screenshot({ path: test.info().outputPath(`sourcing-${kind}-groups.png`), fullPage: true });
    await page.getByRole('button', { name: `Create ${kind}`, exact: true }).click();
    await expect(page.getByRole('checkbox', { name: 'Select REQ-0001', exact: true })).toBeChecked();
    await expect(page.getByRole('checkbox', { name: 'Select REQ-0003', exact: true })).toBeChecked();
    await expect(page.getByRole('checkbox', { name: 'Select REQ-0002', exact: true })).not.toBeChecked();
    await page.getByRole('button', { name: 'Continue', exact: true }).click();
    await expect(page.getByText(/Internal combined estimate: UGX 4,000/)).toBeVisible();
    await expect(page.getByLabel('Sourcing rule').getByRole('option', { name: /Standard sourcing/ })).toHaveCount(1);
  });
}
