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

async function expectNoSidewaysScroll(page: Page, width: number) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width + 1);
}

const mainPages: { path: string; heading: string | RegExp }[] = [
  { path: '/', heading: /^Good (morning|afternoon|evening)/ },
  { path: '/approval-queue', heading: /approval/i },
  { path: '/budget-availability', heading: /budget/i },
  { path: '/purchase-orders', heading: 'Purchase orders' },
  { path: '/reports', heading: 'Reports' },
  { path: '/notifications', heading: 'Notifications & pending actions' },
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

  test(`Budget Holder returns, rejects with a reason and approves at ${width}px`, async ({ page }) => {
    test.setTimeout(150_000);
    page.setDefaultNavigationTimeout(90_000);
    // Three full loads of the approval queue (about 4 s each on the dev server) plus the dialogs
    // run close to the default 30 s limit, so this flow gets the slow-test allowance.
    test.slow();
    await page.setViewportSize({ width, height: 900 });
    await mockApi(page, { roles: ['Budget Holder'], overrides });
    const posted: Record<string, unknown> = {};
    await page.route(/\/api\/requisitions\/31\/(approve|return|reject)\/$/, async (route) => {
      if (route.request().method() !== 'POST') return route.fallback();
      posted[new URL(route.request().url()).pathname.split('/').at(-2) ?? ''] = route.request().postDataJSON();
      await route.fulfill({ json: request });
    });

    const steps = [
      { action: 'Send back for changes', dialog: 'Send Back for Changes', submit: 'Send back for changes', reason: 'Please attach a current quotation.', toast: 'Request sent back for changes.' },
      // Declining takes two steps: write the reason, Continue, then confirm.
      { action: 'Reject', dialog: 'Decline Requisition', submit: 'Continue', confirm: 'Decline requisition', reason: 'The work is already covered by a contract.', toast: 'Request rejected.' },
      { action: 'Approve', dialog: 'Approve Requisition', submit: 'Approve', reason: '', toast: 'Request approved.' },
    ];
    for (const step of steps) {
      // Open the queue, then the request.
      await page.goto('/approval-queue', { waitUntil: 'commit' });
      const requestRow = page.getByRole('region', { name: 'Budget Holder requests' })
        .getByRole('row', { name: new RegExp(request.title) });
      await expect(requestRow).toBeVisible({ timeout: 60_000 });
      await requestRow.click();
      const details = page.getByRole('dialog', { name: 'Request Details' });
      await expect(details.getByText('Annual laboratory maintenance.')).toBeVisible();
      await expectNoSidewaysScroll(page, width);

      await details.getByRole('button', { name: step.action, exact: true }).click();
      const dialog = page.getByRole('alertdialog', { name: step.dialog, exact: true });
      const confirm = dialog.getByRole('button', { name: step.submit, exact: true });
      if (step.reason) {
        await expect(confirm).toBeDisabled();
        await dialog.getByRole('textbox').fill(step.reason);
      }
      await confirm.click();
      if (step.confirm) await page.getByRole('alertdialog').getByRole('button', { name: step.confirm, exact: true }).click();
      await expect(page.getByText(step.toast, { exact: true })).toBeVisible();
    }
    expect(posted).toEqual({
      return: { reason: 'Please attach a current quotation.' },
      reject: { reason: 'The work is already covered by a contract.' },
      approve: { comment: '' },
    });
  });
}
