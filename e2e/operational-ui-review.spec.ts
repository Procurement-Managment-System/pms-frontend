import { expect, test } from '@playwright/test';
import { mockApi, setTheme } from './support/mockApi.ts';
import { rec } from './support/requisitionFixture.ts';

const demoRequest = { ...rec, title: 'Laboratory supplies', status: 'APPROVED', status_display: 'Approved', sourcing_status: 'NOT_ASSIGNED' };

for (const theme of ['light', 'dark'] as const) {
  test(`Procurement queue before analysis and report filters with results (${theme})`, async ({ page }) => {
    await setTheme(page, theme);
    await mockApi(page, {
      roles: ['Procurement Officer'],
      overrides: {
        '/api/requisitions/catalogue-workflow/decisions/': [],
        '/api/requisitions/catalogue-workflow/': [],
        '/api/requisitions/': { count: 1, next: null, previous: null, results: [demoRequest] },
      },
    });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    const title = page.getByRole('heading', { name: 'Approved Requisitions · Next Steps' });
    const chart = page.getByRole('heading', { name: 'Approved Requisitions', exact: true });
    await expect(title).toBeVisible();
    await expect(page.getByRole('button', { name: 'Laboratory supplies' })).toBeVisible();
    expect((await title.boundingBox())!.y).toBeLessThan((await chart.boundingBox())!.y);
    await expect(page.getByRole('button', { name: /Assign sourcing methods/ })).toBeVisible();
    const nextStepPanel = page.getByRole('region', { name: 'Approved Requisitions · Next Steps' });
    const tasksPanel = page.getByRole('region', { name: 'My Tasks' });
    expect((await nextStepPanel.boundingBox())!.height).toBeLessThan((await tasksPanel.boundingBox())!.height);
    await page.screenshot({ path: test.info().outputPath('procurement-overview.png'), animations: 'disabled' });
    await page.goto('/reports');
    const report = page.getByRole('region', { name: 'Reports and filters' });
    await expect(report.getByRole('table')).toContainText('Laboratory supplies');
    await report.getByRole('searchbox', { name: 'Search reports' }).fill('not in this report');
    await expect(report.getByText('No records match these filters.')).toBeVisible();
    await report.getByRole('searchbox', { name: 'Search reports' }).clear();
    await expect(report.getByRole('table')).toContainText('Laboratory supplies');
    await expect(report.getByRole('button', { name: 'Export PDF' })).toBeEnabled();
    await page.screenshot({ path: test.info().outputPath('procurement-reports.png'), animations: 'disabled' });
  });

  test(`Supplier actions before analysis and honest empty order status (${theme})`, async ({ page }) => {
    await setTheme(page, theme);
    await mockApi(page, {
      roles: ['Supplier'],
      overrides: {
        '/api/suppliers/me/documents/': [],
        '/api/suppliers/me/rfqs/': [{
          invitation_id: 42, reference: 'RFQ-DEMO-42', title: 'Classroom stationery',
          closing_at: '2030-12-21T17:00:00+03:00', effective_status: 'PUBLISHED', kind: 'RFQ', quote_status: null, items: [],
        }],
        '/api/suppliers/me/quotations/': [],
        '/api/suppliers/me/awards/': [],
        '/api/suppliers/me/purchase-orders/': [],
      },
    });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    const opportunities = page.getByRole('heading', { name: 'Opportunities', exact: true });
    const chart = page.getByRole('heading', { name: 'Quotations trend' });
    await expect(opportunities).toBeVisible();
    expect((await opportunities.boundingBox())!.y).toBeLessThan((await chart.boundingBox())!.y);
    await expect(page.getByRole('button', { name: 'View RFQ-DEMO-42' })).toBeVisible();
    await expect(page.getByText('No purchase orders yet.', { exact: true })).toBeVisible();
    await expect(page.locator('.supplier-order-donut')).toHaveCount(0);
    await page.screenshot({ path: test.info().outputPath('supplier-overview.png'), animations: 'disabled' });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/supporting-documents');
    const list = page.getByRole('region', { name: 'Document list' });
    await expect(list.getByText('No documents match these filters.')).toBeVisible();
    await expect(list.getByText('Showing 0–0 of 0 documents')).toBeVisible();
    const box = await list.boundingBox();
    expect(box!.height).toBeLessThan(400);
    if (theme === 'dark') {
      const action = page.getByRole('button', { name: 'Submission Form' });
      const colors = await action.evaluate(el => ({ background: getComputedStyle(el).backgroundColor, text: getComputedStyle(el).color }));
      expect(colors.background).not.toBe('rgb(255, 255, 255)');
      expect(colors.background).not.toBe(colors.text);
    }
    await page.getByRole('button', { name: 'Upload Documents' }).click();
    const dialog = page.getByRole('dialog', { name: 'Upload Documents' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Choose Document' })).toBeEnabled();
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
    await page.screenshot({ path: test.info().outputPath('supplier-documents-mobile.png'), animations: 'disabled' });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.screenshot({ path: test.info().outputPath('supplier-documents-desktop.png'), animations: 'disabled' });
  });

  for (const { role, work, analytics } of [
    { role: 'Store Manager', work: 'Recent purchase orders', analytics: 'Delivery status' },
    { role: 'Contract Officer', work: 'Recent contracts', analytics: 'Contract status' },
  ]) {
    test(`${role} work queue above charts (${theme})`, async ({ page }) => {
      await mockApi(page, { roles: [role] });
      await setTheme(page, theme);
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto('/');
      const heading = page.getByRole('heading', { name: work, exact: true });
      const chart = page.getByRole('heading', { name: analytics, exact: true });
      await expect(heading).toBeVisible();
      expect((await heading.boundingBox())!.y).toBeLessThan((await chart.boundingBox())!.y);
      await page.screenshot({ path: test.info().outputPath('overview.png'), animations: 'disabled' });
    });
  }

  test(`Board avoids a non-actionable zero alert but retains queue tabs (${theme})`, async ({ page }) => {
    await mockApi(page, { roles: ['Board Member'] });
    await setTheme(page, theme);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Board approvals', exact: true })).toBeVisible();
    await expect(page.getByRole('region', { name: 'My assigned requests' }).getByRole('table')).toBeVisible();
    await expect(page.locator('.board-alert')).toHaveCount(0);
    await page.getByRole('button', { name: 'Decision history' }).click();
    await expect(page.getByRole('button', { name: 'Completed 0' })).toHaveAttribute('aria-pressed', 'true');
    await page.screenshot({ path: test.info().outputPath('board-approvals.png'), animations: 'disabled' });
  });

  test(`Executive queue and financial metric surfaces stay compact (${theme})`, async ({ page }) => {
    await mockApi(page, { roles: ['Chief Financial Officer'] });
    await setTheme(page, theme);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    const summary = page.getByRole('region', { name: 'Dashboard summary' });
    await expect(summary).toBeVisible();
    await expect(summary.locator('article')).toHaveCount(4);
    const height = (await summary.locator('article').first().boundingBox())?.height;
    expect(height).toBeLessThan(180);
    await expect(page.getByRole('heading', { name: 'Requests awaiting your decision' })).toBeVisible();
    await page.screenshot({ path: test.info().outputPath('executive-overview.png'), animations: 'disabled' });
  });
}
