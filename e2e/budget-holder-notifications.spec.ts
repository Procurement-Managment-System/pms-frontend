import { expect, test } from '@playwright/test';
import { mockApi } from './support/mockApi.ts';

const alert = {
  id: 1, event: 'budget_exhaustion', title: 'Sciences budget alert', message: 'Reagent budget is close to its limit.',
  related_type: 'configuration.budgetitem', related_id: '3', is_read: false, created_at: '2026-11-20T10:00:00Z',
  action_required: false, is_overdue: false, urgency: 'normal', due_at: null, submission_at: null,
};

function trackRequests(page: import('@playwright/test').Page) {
  const paths: string[] = [];
  page.on('request', (request) => paths.push(new URL(request.url()).pathname.replace(/^\/backend/, '')));
  return paths;
}

for (const width of [360, 768, 1280]) {
  test(`Budget Holder notifications use the Finance layout at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const paths = trackRequests(page);
    await mockApi(page, { roles: ['Budget Holder'], overrides: { '/api/notifications/': [alert] } });
    await page.goto('/notifications');

    await expect(page.getByRole('heading', { name: 'Notifications & pending actions' })).toBeVisible();
    await expect(page.getByText('Budget Holder / Notifications')).toBeVisible();
    await expect(page.getByRole('tablist', { name: 'Budget Holder work views' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Budget Holder notifications' }).getByText('Sciences budget alert')).toBeVisible();
    expect(paths).toContain('/api/notifications/');
    expect(paths.some((path) => path.startsWith('/api/requisitions/review/'))).toBe(true);
    expect(paths.some((path) => path.startsWith('/api/finance/'))).toBe(false);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width + 1);
  });
}

test('Finance notifications keep the Finance feed and wording', async ({ page }) => {
  const paths = trackRequests(page);
  await mockApi(page, { roles: ['Finance Officer'], overrides: { '/api/finance/notifications/': [alert] } });
  await page.goto('/notifications', { waitUntil: 'commit' });

  await expect(page.getByText('Finance / Notifications')).toBeVisible();
  await expect(page.getByText('Track Finance approvals, unread alerts, and requests that have passed their configured response time.')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Finance notifications' }).getByText('Sciences budget alert')).toBeVisible();
  expect(paths).toContain('/api/finance/notifications/');
  expect(paths.some((path) => path.startsWith('/api/finance/review/'))).toBe(true);
});
