import { expect, test } from '@playwright/test';
import { mockApi } from './support/mockApi.ts';

// UAT 22 Dec (section 6): the supplier quote form was cramped and its Submit
// button was hidden at normal zoom. It must stay reachable on a laptop screen.
const rfq = {
  invitation_id: 5, reference: 'RFQ-000005', title: 'Classroom chairs', kind: 'RFQ', kind_display: 'Request for quotation',
  closing_at: '2030-01-10T12:00:00+03:00', effective_status: 'PUBLISHED', quote_status: null,
  items: Array.from({ length: 8 }, (_, index) => ({ name: `Chair model ${index + 1}`, details: 'Stackable', quantity: 10, unit: 'Each' })),
  lots: [], attachments: [],
};

for (const viewport of [{ width: 1366, height: 768 }, { width: 1280, height: 720 }, { width: 390, height: 844 }]) {
  test(`the quote form keeps Submit in view at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await mockApi(page, {
      roles: ['Supplier'],
      overrides: { '/api/suppliers/me/rfqs/5/': rfq, '/api/suppliers/me/rfqs/': [rfq] },
    });
    // A supplier session as the backend sends it: the permission and its workspace.
    await page.route((url) => url.pathname.endsWith('/api/auth/session/') || url.pathname.endsWith('/api/auth/session'), (route) =>
      route.fulfill({ json: { authenticated: true, user: {
        id: '1', email: 'supplier@example.test', name: 'Example Supplies', roles: ['Supplier'],
        permissions: ['pms.supplier.portal'], workspaces: ['supplier'],
      } } }));
    await page.goto('/opportunities-rfqs');
    await page.getByRole('button', { name: 'Submit quote' }).first().click();
    const submit = page.getByRole('button', { name: /Submit quotation/ });
    await expect(submit).toBeVisible();
    await page.screenshot({ path: test.info().outputPath(`quote-form-${viewport.width}.png`), fullPage: false });
    await expect(submit).toBeInViewport();
    // Readable text: no label smaller than 12px.
    const smallest = await page.locator('.supplier-quote-form label').evaluateAll((labels) =>
      Math.min(...labels.map((label) => parseFloat(getComputedStyle(label).fontSize))));
    expect(smallest).toBeGreaterThanOrEqual(12);
  });
}
