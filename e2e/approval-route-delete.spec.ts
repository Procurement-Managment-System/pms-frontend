import { expect, test } from '@playwright/test';
import { mockApi, setTheme } from './support/mockApi.ts';

// A System Administrator deletes an approval route after confirming, and sees
// the server's reason when a route still has requests waiting on it.
const route = (id: number, name: string) => ({
  id: `route:${id}`, name, code: `ROUTE-${id}`, value: `${name} description`, owner: 'System Administrator',
  status: 'Active', scope: 'All schools',
  details: { requisition_type: 'any', selection_priority: 1000, stages: [{ name: 'Finance check', order: 1, approval_level: null }] },
});

function workspace(routes: ReturnType<typeof route>[]) {
  return {
    records: { 'Approval matrix': routes }, schools: [], changes: [], financial_year: null,
    summary: { organisational_units: 0, allocation: '0', drafts: 0, pending_review: 0 },
    users: [], approval_levels: [], notification_events: [], audit: [], current_user_id: 1, open_access: false,
  };
}

async function openRoutes(page: import('@playwright/test').Page, theme: 'light' | 'dark', deleteStatus: number) {
  let routes = [route(4, 'Capital expenditure'), route(5, 'Emergency goods')];
  await setTheme(page, theme);
  await mockApi(page, { roles: ['System Administrator'] });
  await page.route((url) => url.pathname.endsWith('/api/auth/session/') || url.pathname.endsWith('/api/auth/session'), (request) =>
    request.fulfill({ json: { authenticated: true, user: {
      id: '1', email: 'admin@example.test', name: 'System Administrator', roles: ['System Administrator'],
      permissions: ['pms.system.admin', 'pms.request'], workspaces: ['system-admin'],
    } } }));
  await page.route('**/api/configuration/workspace/**', (request) => request.fulfill({ json: workspace(routes) }));
  const deletes: string[] = [];
  await page.route('**/api/workflow-routes/**', (request) => {
    if (request.request().method() !== 'DELETE') return request.fallback();
    deletes.push(new URL(request.request().url()).pathname.replace(/^\/backend/, ''));
    if (deleteStatus !== 204) {
      return request.fulfill({ status: deleteStatus, json: { detail: ['This route has requests in progress and cannot be deleted.'] } });
    }
    routes = routes.filter((item) => item.id !== 'route:4');
    return request.fulfill({ status: 204, body: '' });
  });
  await page.goto('/procurement-configuration');
  await page.getByRole('navigation', { name: 'Workspace navigation' }).getByRole('button', { name: 'Approval matrix' }).click();
  await expect(page.getByRole('heading', { name: 'Approval Routes', level: 1 })).toBeVisible();
  return deletes;
}

for (const theme of ['light', 'dark'] as const) {
  test(`deletes an approval route after confirming (${theme})`, async ({ page }, testInfo) => {
    const deletes = await openRoutes(page, theme, 204);
    await page.getByRole('button', { name: 'Delete Capital expenditure' }).click();
    const dialog = page.getByRole('dialog', { name: 'Delete Capital expenditure?' });
    await expect(dialog.getByText(/approval stages \(1\) and escalation rules/)).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath(`delete-route-${theme}.png`) });
    await dialog.getByRole('button', { name: 'Delete route' }).click();
    await expect(dialog).toBeHidden();
    expect(deletes).toEqual(['/api/workflow-routes/4/']);
    await expect(page.getByText('Capital expenditure', { exact: true })).toHaveCount(0);
    await expect(page.getByText('Emergency goods', { exact: true })).toBeVisible();
  });
}

test('shows why a route with requests in progress cannot be deleted', async ({ page }) => {
  await openRoutes(page, 'light', 400);
  await page.getByRole('button', { name: 'Delete Capital expenditure' }).click();
  const dialog = page.getByRole('dialog', { name: 'Delete Capital expenditure?' });
  await dialog.getByRole('button', { name: 'Delete route' }).click();
  await expect(dialog.getByRole('alert')).toContainText('requests in progress');
  await expect(dialog).toBeVisible();
});
