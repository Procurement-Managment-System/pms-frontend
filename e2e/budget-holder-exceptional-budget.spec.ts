import { expect, test } from '@playwright/test';
import { mockApi } from './support/mockApi.ts';

const record = {
  id: 31, requester: 2, requester_name: 'Lab Officer', title: 'Microscope servicing', department: 3,
  department_name: 'Sciences', status: 'SUBMITTED', status_display: 'Submitted', can_review: true,
  estimated_total: '250000.00', submitted_at: '2026-11-20T09:00:00Z', created_at: '2026-11-20T09:00:00Z',
  updated_at: '2026-11-20T09:00:00Z', items: [], attachments: [],
  available_actions: ['return', 'reject'],
  department_budget: { has_budget: true, available: '100000.00', requires_exception: true },
};

for (const width of [360, 768, 1280]) {
  test(`Budget Holder refers an exception with the shared dialog at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await mockApi(page, {
      roles: ['Budget Holder'],
      overrides: {
        '/api/requisitions/review/31/': record,
        '/api/requisitions/review/': { count: 1, next: null, previous: null, results: [record] },
      },
    });
    let posted: unknown = null;
    await page.route('**/api/requisitions/31/budget-exception/', async (route) => {
      if (route.request().method() !== 'POST') return route.fallback();
      posted = route.request().postDataJSON();
      await route.fulfill({ json: { ...record, budget_exception_requested_at: '2026-11-24T09:00:00Z' } });
    });

    await page.goto('/budget-availability');
    await page.getByRole('tab', { name: 'Exceptional Budget' }).click();
    const decision = page.getByRole('heading', { name: 'Available Actions' }).locator('..');
    await expect(decision.getByRole('button', { name: 'Approve' })).toHaveCount(0);
    await decision.getByRole('button', { name: 'Request exception' }).click();
    const dialog = page.getByRole('dialog', { name: 'Request exception review', exact: true });
    await dialog.getByRole('textbox').fill('This maintenance cannot wait.');
    await dialog.getByRole('button', { name: 'Request exception review', exact: true }).click();
    await expect(page.getByText('Sent for exception review.', { exact: true })).toBeVisible();
    expect(posted).toEqual({ reason: 'This maintenance cannot wait.' });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width + 1);
  });
}

const blocked = {
  ...record,
  available_actions: ['return', 'reject'],
  approval_blocked_reason: 'The request total of UGX 250,000.00 is above your approval limit of UGX 100,000.00.',
};

for (const width of [360, 768, 1280]) {
  test(`Exceptional Budget explains why Approve is disabled at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await mockApi(page, {
      roles: ['Budget Holder'],
      overrides: {
        '/api/requisitions/review/31/': blocked,
        '/api/requisitions/review/': { count: 1, next: null, previous: null, results: [blocked] },
      },
    });
    await page.goto('/budget-availability');
    await page.getByRole('tab', { name: 'Exceptional Budget' }).click();
    const decision = page.getByRole('heading', { name: 'Available Actions' }).locator('..');
    const approve = decision.getByRole('button', { name: 'Approve' });
    await expect(approve).toBeDisabled();
    await expect(approve).toHaveAttribute('title', blocked.approval_blocked_reason);
    await expect(approve).toHaveAccessibleDescription(blocked.approval_blocked_reason);
    await expect(decision.getByText(blocked.approval_blocked_reason, { exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width + 1);
  });
}
