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

for (const decision of [
  { title: 'approve', action: 'Approve', endpoint: 'approve', dialog: 'Approve Requisition', submit: 'Approve', toast: 'Request approved.' },
  { title: 'return', action: 'Send back for changes', endpoint: 'return', dialog: 'Send Back for Changes', submit: 'Send back for changes', toast: 'Request sent back for changes.', reason: 'Please attach a more recent quotation.' },
  // Declining takes two steps: write the reason, Continue, then confirm.
  { title: 'reject', action: 'Reject', endpoint: 'reject', dialog: 'Decline Requisition', submit: 'Continue', confirm: 'Decline requisition', toast: 'Request rejected.', reason: 'The work is already covered.' },
  { title: 'refer an exception', action: 'Request exception', endpoint: 'budget-exception', dialog: 'Request exception review', submit: 'Request exception review', role: 'dialog' as const, toast: 'Sent for exception review.', reason: 'This maintenance cannot wait.' },
]) {
  test(`Budget Holder can ${decision.title} a scoped request`, async ({ page }) => {
    const record = {
      ...review,
      available_actions: decision.endpoint === 'budget-exception' ? ['return', 'reject'] : ['approve', 'return', 'reject'],
      department_budget: { ...review.department_budget, requires_exception: decision.endpoint === 'budget-exception' },
    };
    await mockApi(page, {
      roles: ['Budget Holder'],
      overrides: {
        '/api/requisitions/review/31/': record,
        '/api/requisitions/review/': { count: 1, next: null, previous: null, results: [record] },
      },
    });
    await page.route(`**/api/requisitions/31/${decision.endpoint}/`, async (route) => {
      if (route.request().method() !== 'POST') return route.fallback();
      expect(route.request().postDataJSON()).toEqual(decision.reason ? { reason: decision.reason } : { comment: '' });
      await route.fulfill({ json: record });
    });
    await page.goto('/approval-queue');
    await page.getByRole('region', { name: 'Budget Holder requests' }).getByText(record.title, { exact: true }).click();
    const details = page.getByRole('dialog', { name: 'Request Details' });
    await details.getByRole('button', { name: decision.action, exact: true }).click();
    const dialog = page.getByRole(decision.role ?? 'alertdialog', { name: decision.dialog, exact: true });
    const submit = dialog.getByRole('button', { name: decision.submit, exact: true });
    if (decision.reason) {
      await expect(submit).toBeDisabled();
      await dialog.getByRole('textbox').fill(decision.reason);
    }
    await submit.click();
    if (decision.confirm) await page.getByRole('alertdialog').getByRole('button', { name: decision.confirm, exact: true }).click();
    await expect(page.getByText(decision.toast, { exact: true })).toBeVisible();
    await expect(details).toHaveCount(0);
  });
}

test('Budget Holder sees the server explanation when approval is blocked', async ({ page }) => {
  await mockApi(page, {
    roles: ['Budget Holder'],
    overrides: {
      '/api/requisitions/review/31/': { ...review, available_actions: ['approve', 'return', 'reject'] },
      '/api/requisitions/review/': { count: 1, next: null, previous: null, results: [review] },
    },
  });
  const reason = 'You already acted on this request at another approval stage.';
  await page.route('**/api/requisitions/31/approve/', (route) =>
    route.fulfill({ status: 403, json: { detail: reason } }),
  );
  await page.goto('/approval-queue');
  await page.getByRole('region', { name: 'Budget Holder requests' }).getByText(review.title, { exact: true }).click();
  await page.getByRole('dialog', { name: 'Request Details' }).getByRole('button', { name: 'Approve', exact: true }).click();
  const dialog = page.getByRole('alertdialog', { name: 'Approve Requisition' });
  await dialog.getByRole('button', { name: 'Approve', exact: true }).click();
  await expect(dialog.getByRole('alert')).toHaveText(reason);
});

test('Budget Holder approval history shows the recorded returning stage and reason', async ({ page }) => {
  await mockApi(page, {
    roles: ['Budget Holder'],
    overrides: {
      '/api/requisitions/review/31/': review,
      '/api/requisitions/review/': { count: 1, next: null, previous: null, results: [review] },
      '/api/requisitions/31/approval-history/': {
        requisition: 31, title: review.title, current_stage: null, pending_approvers: [], stages: [],
        history: [{
          id: 3, action: 'Returned', stage: 'Budget Holder', stage_id: 5, approver: 'Budget reviewer',
          approver_id: 12, details: 'Attach a current quotation.', timestamp: '2026-11-21T09:00:00Z',
        }],
      },
    },
  });
  await page.goto('/approval-queue');
  await page.getByRole('region', { name: 'Budget Holder requests' }).getByText(review.title, { exact: true }).click();
  const detail = page.getByRole('dialog', { name: 'Request Details' });
  await detail.getByRole('button', { name: 'View approval history' }).click();
  const history = detail.getByRole('region', { name: 'Approval history' });
  await expect(history.getByText('Budget Holder', { exact: true })).toBeVisible();
  await expect(history.getByText('Attach a current quotation.')).toBeVisible();
});

test('Budget Holder review explains a request saved without the optional justification', async ({ page }) => {
  const blank = { ...review, justification: '' };
  await mockApi(page, {
    roles: ['Budget Holder'],
    overrides: {
      '/api/requisitions/review/31/': blank,
      '/api/requisitions/review/': { count: 1, next: null, previous: null, results: [blank] },
    },
  });
  await page.goto('/approval-queue');
  await page.getByRole('region', { name: 'Budget Holder requests' }).getByText(review.title, { exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Request Details' }).getByText('No justification was provided.')).toBeVisible();
});

test('Finance review shows the saved justification', async ({ page }) => {
  const financeReview = { ...review, finance_budget_validation: null, can_validate_budget: true };
  await mockApi(page, {
    roles: ['Finance Officer'],
    overrides: {
      '/api/finance/review/31/': financeReview,
      '/api/finance/review/': { count: 1, next: null, previous: null, results: [financeReview] },
    },
  });
  await page.goto('/request-review');
  await page.getByRole('region', { name: 'Finance requests' }).getByText(review.title, { exact: true }).click();
  const detail = page.getByRole('dialog', { name: 'Request Details' });
  await expect(detail.getByRole('heading', { name: 'Justification' })).toBeVisible();
  await expect(detail.getByText('Annual laboratory maintenance.')).toBeVisible();
});

const blockedReasons = {
  'Budget Holder': 'You submitted this request, so you cannot approve it (segregation of duties).',
  Finance: 'You already acted on this request at another approval stage, so you cannot approve it (segregation of duties).',
} as const;

for (const width of [360, 768, 1280]) {
  for (const [role, reason] of Object.entries(blockedReasons)) {
    test(`${role} review detail explains why Approve is disabled at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      const finance = role === 'Finance';
      const record = {
        ...review,
        can_approve: false,
        can_validate_budget: false,
        finance_budget_validation: null,
        available_actions: ['return', 'reject'],
        approval_blocked_reason: reason,
      };
      const base = finance ? '/api/finance/review/' : '/api/requisitions/review/';
      await mockApi(page, {
        roles: [finance ? 'Finance Officer' : 'Budget Holder'],
        overrides: {
          [`${base}31/`]: record,
          [base]: { count: 1, next: null, previous: null, results: [record] },
        },
      });
      await page.goto(finance ? '/request-review' : '/approval-queue');
      await page.getByRole('region', { name: finance ? 'Finance requests' : 'Budget Holder requests' })
        .getByText(review.title, { exact: true }).click();
      const detail = page.getByRole('dialog', { name: 'Request Details' });
      const approve = detail.getByRole('button', { name: finance ? 'Verify & Approve' : 'Approve', exact: true });
      await expect(approve).toBeDisabled();
      await expect(approve).toHaveAttribute('title', reason);
      await expect(approve).toHaveAccessibleDescription(reason);
      await expect(detail.getByText(reason, { exact: true })).toBeVisible();
      await expect(detail.getByText('Approval is unavailable for this request.')).toHaveCount(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width + 1);
    });
  }

  test(`Budget Holder review detail shows no reason when Approve is available at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const record = { ...review, available_actions: ['approve', 'return', 'reject'], approval_blocked_reason: null };
    await mockApi(page, {
      roles: ['Budget Holder'],
      overrides: {
        '/api/requisitions/review/31/': record,
        '/api/requisitions/review/': { count: 1, next: null, previous: null, results: [record] },
      },
    });
    await page.goto('/approval-queue');
    await page.getByRole('region', { name: 'Budget Holder requests' }).getByText(review.title, { exact: true }).click();
    const approve = page.getByRole('dialog', { name: 'Request Details' }).getByRole('button', { name: 'Approve', exact: true });
    await expect(approve).toBeEnabled();
    await expect(approve).not.toHaveAttribute('title');
    await expect(page.locator('.approval-blocked-reason')).toHaveCount(0);
  });
}
