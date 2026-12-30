import { expect, test, type Page } from '@playwright/test';
import { mockApi } from './support/mockApi.ts';

const request = {
  id: 31, requester: 2, requester_name: 'Lab Officer', title: 'Microscope servicing', department: 3,
  department_name: 'Sciences', budget_line_name: 'Equipment maintenance', justification: 'Annual laboratory maintenance.',
  status: 'SUBMITTED', status_display: 'Submitted', can_review: true, can_approve: true, can_reject: true, can_return: true,
  available_actions: ['approve', 'return', 'reject'], estimated_total: '250000.00',
  submitted_at: '2026-11-20T09:00:00Z', created_at: '2026-11-20T09:00:00Z', updated_at: '2026-11-20T09:00:00Z',
  department_budget: {
    has_budget: true, allocated: '4000000.00', committed: '500000.00', spent: '1000000.00',
    available: '2500000.00', available_after_request: '2250000.00', exceeds_available: false,
  },
  items: [], attachments: [],
};

const overrides = {
  '/api/requisitions/review/31/': request,
  '/api/requisitions/review/': { count: 1, next: null, previous: null, results: [request] },
};

// Every requisition goes through the catalogue workflow: the approval queue lists it there.
// The decisions path comes first: overrides match by path prefix.
const catalogueQueue = {
  '/api/requisitions/catalogue-workflow/decisions/': [],
  '/api/requisitions/catalogue-workflow/': [{
    id: 31, title: 'Microscope servicing', status: 'SUBMITTED', requester_name: 'Lab Officer',
    destination: 'Kibuli Primary', required_date: '2026-12-30', total: '250000.00',
    review_tasks: [], higher_approvals: [],
    groups: [{
      id: 5, revision: 1, status: 'PENDING', procurement_class: 'academic', line_ids: [1], reserved_amount: '250000.00',
      can_claim: true, can_decide: false, claimed_by: null, claimed_by_name: null,
    }],
  }],
};

async function expectNoSidewaysScroll(page: Page, width: number) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width + 1);
}

const mainPages: { path: string; heading: string | RegExp }[] = [
  { path: '/', heading: /^Good (morning|afternoon|evening)/ },
  { path: '/approval-queue', heading: 'Requisitions' },
  { path: '/budget-availability', heading: /budget/i },
  { path: '/purchase-orders', heading: 'Purchase orders' },
  { path: '/reports', heading: 'Reports' },
  { path: '/notifications', heading: 'Notifications' },
];

for (const width of [360, 768, 1280]) {
  for (const { path, heading } of mainPages) {
    test(`Budget Holder ${path} fits at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await mockApi(page, { roles: ['Budget Holder'], overrides });
      await page.goto(path);
      await expect(page.getByRole('heading', { name: heading }).first()).toBeVisible();
      await expectNoSidewaysScroll(page, width);
    });
  }

  test(`Budget Holder sees requisitions waiting for them at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await mockApi(page, { roles: ['Budget Holder'], overrides: { ...overrides, ...catalogueQueue } });
    await page.goto('/approval-queue');
    const table = page.getByRole('region', { name: 'Requisitions' });
    await expect(table.getByRole('radio', { name: 'Waiting for you (1)' })).toBeVisible();
    const row = table.getByRole('row', { name: /REQ-0031/ });
    await expect(row).toContainText('Microscope servicing');
    await expect(row).toContainText('Kibuli Primary');
    await expect(row).toContainText('250,000');
    await expect(row).toContainText('Waiting for you · not claimed');
    await expectNoSidewaysScroll(page, width);
  });
}

test('Procurement sees a count on Requisitions and reviews work there', async ({ page }) => {
  await mockApi(page, { roles: ['Procurement Officer'], overrides: catalogueQueue });
  await page.goto('/');
  const link = page.getByRole('button', { name: 'Requisitions 1', exact: true });
  await expect(link).toBeVisible();
  const queue = page.getByRole('region', { name: 'Pending requisition approvals' });
  await expect(queue).toHaveCount(0);
  await link.click();
  await expect(queue.getByRole('button', { name: 'Open REQ-0031' })).toBeVisible();
  await page.route(/\/api\/requisitions\/catalogue-workflow\/(\?.*)?$/, route => route.fulfill({ json: [] }));
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(queue).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Requisitions', exact: true })).toBeVisible();
});
