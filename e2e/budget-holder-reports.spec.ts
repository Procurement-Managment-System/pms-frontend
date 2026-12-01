import { expect, test } from '@playwright/test';
import { mockApi } from './support/mockApi.ts';

const reportType = {
  report_type: 'department_spending', audience: 'department_head', name: 'Department spending',
  description: 'Spending against your budget lines.', filters: ['department', 'date_from', 'date_to'],
  export_formats: ['csv', 'json'],
};
const snapshot = {
  id: 7, report_type: 'department_spending', report_type_label: 'Department spending', title: 'Department spending',
  status: 'COMPLETED', filters: { report_type: 'department_spending', department: '4' }, record_count: 3,
  is_truncated: false, generated_at: '2026-11-23T09:00:00Z', generated_by_username: 'holder',
};

for (const width of [360, 768, 1280]) {
  test(`Budget Holder exports a report through the server at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await mockApi(page, {
      roles: ['Budget Holder'],
      overrides: {
        '/api/reports/types/': [reportType],
        '/api/budget-submissions/options/': {
          schools: [], financial_years: [],
          cost_centers: [{ id: 2, department_id: 4, department__name: 'Science' }],
        },
        '/api/reports/': { count: 1, next: null, previous: null, results: [snapshot] },
      },
    });
    await page.route((url) => url.pathname.includes('/api/reports/7/export/'), (route) => route.fulfill({
      status: 200, contentType: 'text/csv; charset=utf-8', body: 'department,spent\nScience,1000\n',
      headers: { 'Content-Disposition': 'attachment; filename="department-spending-7.csv"' },
    }));

    await page.goto('/reports');
    await expect(page.getByRole('heading', { level: 1, name: 'Reports' })).toBeVisible();
    const format = page.getByRole('combobox', { name: 'Report format' });
    await expect(format.locator('option')).toHaveText(['Excel-compatible CSV', 'PDF document']);

    const exportRequest = page.waitForRequest((request) => request.url().includes('/api/reports/7/export/'));
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Download report', exact: true }).click();
    expect(new URL((await exportRequest).url()).searchParams.get('export_format')).toBe('csv');
    expect((await download).suggestedFilename()).toBe('Department spending-7.csv');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width + 1);
  });
}
