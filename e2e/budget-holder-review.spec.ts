import { expect, test } from '@playwright/test';
import { mockApi } from './support/mockApi.ts';

const review = {
  id: 31,
  requester: 2,
  requester_name: 'Lab Officer',
  title: 'Microscope servicing',
  department: 3,
  department_name: 'Sciences',
  budget_line_name: 'Equipment maintenance',
  justification: 'Annual laboratory maintenance.',
  status: 'SUBMITTED',
  status_display: 'Submitted',
  can_review: true,
  can_approve: true,
  can_reject: true,
  can_return: true,
  estimated_total: '250000.00',
  submitted_at: '2026-11-20T09:00:00Z',
  created_at: '2026-11-20T09:00:00Z',
  updated_at: '2026-11-20T09:00:00Z',
  department_budget: {
    has_budget: true, allocated: '4000000.00', committed: '500000.00', spent: '1000000.00',
    available: '2500000.00', available_after_request: '2250000.00', exceeds_available: false,
  },
  items: [],
  attachments: [{
    id: 17, original_name: 'Service quotation.txt', file: '', uploaded_at: '2026-11-20T09:00:00Z',
    download_url: '/api/requisitions/31/attachments/17/download/',
  }],
};

for (const width of [360, 768, 1280]) {
  test(`Budget Holder opens scoped review details at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const requests: string[] = [];
    page.on('request', (request) => requests.push(new URL(request.url()).pathname));
    await mockApi(page, {
      roles: ['Budget Holder'],
      overrides: {
        '/api/requisitions/review/31/': review,
        '/api/requisitions/review/': { count: 1, next: null, previous: null, results: [review] },
      },
    });
    await page.goto('/approval-queue');
    const table = page.getByRole('region', { name: 'Budget Holder requests' });
    await table.getByText('Microscope servicing', { exact: true }).click();
    const detail = page.getByRole('dialog', { name: 'Request Details' });
    await expect(detail.getByText('Equipment maintenance')).toBeVisible();
    await expect(detail.getByText('Annual laboratory maintenance.')).toBeVisible();
    await expect(detail.getByText('UGX 2,500,000')).toBeVisible();
    await expect(detail.getByText('25%')).toBeVisible();
    await expect(detail.getByText('Service quotation.txt')).toBeVisible();
    expect(requests.some((path) => path.endsWith('/api/requisitions/review/31/'))).toBe(true);
    expect(requests.some((path) => path.includes('/api/finance/review/'))).toBe(false);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width + 1);
    await detail.getByRole('button', { name: 'Close request details' }).click();
    await expect(detail).toHaveCount(0);
  });
}
