import { expect, test } from '@playwright/test';
import { mockApi, setTheme } from './support/mockApi.ts';
import { rec } from './support/requisitionFixture.ts';

for (const theme of ['light','dark'] as const) {
  test(`Reviewer sees only actionable reviews, clear counts and alerts in ${theme}`, async ({page}) => {
    await setTheme(page, theme);
    await mockApi(page, { roles: ['Reviewer'], overrides: {
      '/api/requisitions/catalogue-workflow/decisions/': [
        { id: 9, requisition: 202, title: 'Reviewed paper', decision: 'approved', stage: 'review', decided_at: '2026-11-23T10:00:00Z' },
      ],
      '/api/requisitions/catalogue-workflow/': [
        { id: 201, title: 'Catalogue paper', requester_name: 'Demo Requester', submitted_at: '2026-11-23T09:00:00Z', status: 'SUBMITTED', groups: [], review_tasks: [{id: 1, group: 1, revision: 1, line_ids: [1], can_claim: true, can_decide: false}], higher_approvals: [] },
        { id: 203, title: 'Not actionable', status: 'SUBMITTED', groups: [], review_tasks: [], higher_approvals: [] },
      ],
      '/api/requisitions/review/history/': [],
      '/api/requisitions/review/': [{ ...rec, id: 204, title: 'Legacy laptop' }],
      '/api/notifications/': [{ id: 10, title: 'Review reminder', message: 'Please review', is_read: false }],
    }});
    await page.setViewportSize({width: 1440, height: 900});
    await page.goto('/reviewer');
    const summary = page.getByRole('region', {name:'Review summary'});
    await expect(summary).toBeVisible();
    await expect(summary.getByText('Pending review')).toBeVisible();
    await expect(summary.getByText('2',{exact:true})).toBeVisible();
    await expect(summary.getByText('2',{exact:true})).toHaveCSS('font-size','27px');
    await expect(summary.getByText('1',{exact:true})).toBeVisible();
    await expect(page.getByText('Catalogue paper',{exact:true})).toBeVisible();
    await expect(page.getByText('Legacy laptop',{exact:true})).toBeVisible();
    await expect(page.getByText('Not actionable',{exact:true})).toHaveCount(0);
    await expect(page.getByText('1 unread alert')).toBeVisible();
    await expect(page.getByRole('heading',{name:'Review status'})).toHaveCount(0);
    await expect(page.locator('#workspace-sidebar').getByText('Contracts',{exact:true})).toHaveCount(0);
    await page.setViewportSize({width:390,height:844});
    await expect(summary).toBeVisible();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
    await page.goto('/reviewer/approvals');
    const queue=page.getByRole('region',{name:'Review queue'});
    await expect(queue).toBeVisible();
    await expect(queue.getByText('Catalogue paper',{exact:true})).toBeVisible();
    await expect(queue.getByText('Legacy laptop',{exact:true})).toBeVisible();
    await expect(queue.getByRole('table')).toHaveCount(1);
    await queue.getByRole('searchbox').fill('Legacy laptop');
    await expect(queue.getByText('Catalogue paper',{exact:true})).toHaveCount(0);
    await expect(queue.getByText('Legacy laptop',{exact:true})).toBeVisible();
  });
}
