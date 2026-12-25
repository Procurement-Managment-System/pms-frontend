import { expect, test } from '@playwright/test';
import { mockApi, setTheme } from './support/mockApi.ts';

for (const theme of ['light', 'dark'] as const) {
  test(`Requester tracking names actual catalogue claimants and unclaimed work (${theme})`, async ({ page }) => {
    await setTheme(page, theme);
    const record = {
      id: 42, routing_mode: 'catalogue', title: 'Classroom books',
      requester_name: 'Demo User', status: 'SUBMITTED', request_type: 'goods',
      submitted_at: '2026-12-01T08:00:00Z', created_at: '2026-12-01T08:00:00Z',
      campus: 'Kibuli', attachments: [], items: [{id: 11, catalogue_item_name: 'Books', quantity: 4}],
      catalogue_workflow: {
        revision: 1,
        groups: [
          {id: 20, revision: 1, procurement_class: 'academic', status: 'REVIEW', line_ids: [11], reason: ''},
          {id: 21, revision: 1, procurement_class: 'non_academic', status: 'PENDING', line_ids: [], reason: '',
            claimed_by: 5, claimed_by_name: 'Alex Approver'},
          {id: 22, revision: 1, procurement_class: 'shop_services', status: 'PENDING', line_ids: [], reason: ''},
        ],
        review_tasks: [
          {id: 1, group: 20, status: 'CLAIMED', claimed_by: 3, claimed_by_name: 'Jordan Reviewer', line_ids: [11]},
          {id: 2, group: 20, status: 'OPEN', claimed_by: null, claimed_by_name: null, line_ids: []},
        ],
        higher_approvals: [{id: 31, level: 4, name: 'Finance', status: 'PENDING'}],
      },
    };
    await mockApi(page, {
      roles: ['General User'],
      overrides: {
        '/api/requisitions/42/tracking/': {id: 42, status: 'SUBMITTED'},
        '/api/requisitions/42/': record,
        '/api/requisitions/my/42/attachments/': [],
        '/api/requisitions/my/42/': record,
        '/api/requisitions/my/': [record],
      },
    });
    await page.goto('/requests?requestId=42');
    const progress = page.getByRole('region', { name: 'Catalogue request progress' });
    await expect(progress.getByText('Review claimed by Jordan Reviewer')).toBeVisible();
    await expect(progress.getByText('Awaiting reviewer claim')).toBeVisible();
    await expect(progress.getByText('Approval claimed by Alex Approver')).toBeVisible();
    await expect(progress.getByText('Awaiting approver claim')).toBeVisible();
    await expect(progress.getByText('Finance: pending')).toBeVisible();
    await progress.screenshot({ path: test.info().outputPath('catalogue-claimants.png'), animations: 'disabled' });
  });
}
