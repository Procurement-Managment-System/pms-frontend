import { expect, test } from '@playwright/test';
import { mockApi } from './support/mockApi.ts';

const tender = { id: 5, reference: 'RFQ-000005', title: 'Lab reagents', requisition: 42, kind: 'RFQ',
  invitation_mode: 'RESTRICTED', effective_status: 'CLOSED', closing_at: '2026-01-02T09:00:00Z' };
const quote = { id: 3, supplier_name: 'Medline', status: 'UNDER_EVALUATION', amount: '9500', currency: 'UGX' };
const result = { id: 12, requisition: 42, solicitation: 5, requisition_title: tender.title, recommendation: 'award',
  source: 'COMMITTEE', committee_members: ['Ann', 'Grace'], recommended_quote: 3, score: '95', criteria: 'Evaluation committee',
  evaluation_date: '2026-01-04T09:00:00Z', notes: 'Meets all requirements' };
const awards = '/api/requisitions/solicitations/5/awards/';
const overrides = {
  [awards]: [],
  '/api/requisitions/solicitations/5/quotes/': [quote],
  '/api/requisitions/solicitations/': [tender],
  '/api/procurement/bid-evaluations/': [result],
};

test('procurement tracks an award without supplier decision controls', async ({ page }) => {
  await mockApi(page, { roles: ['Procurement Officer'], overrides });
  await page.route(url => url.pathname.endsWith('/api/requisitions/'), route =>
    route.fulfill({ json: [{ id: 42, title: tender.title, status: 'APPROVED', items: [] }] }));
  await page.goto('/bid-evaluation');
  await expect(page.getByText('REQ-0042 \u00b7 Lab reagents')).toBeVisible();
  await page.getByText('Awaiting CFO award').click();
  await expect(page.getByText('Recommended supplier: Medline')).toBeVisible();
  await expect(page.getByRole('button', { name: /finalize award|approve supplier award|save draft award/i })).toHaveCount(0);
});

test('CFO sees the actual members and decides the tender', async ({ page }) => {
  await mockApi(page, { roles: ['Chief Financial Officer'], overrides });
  const draft = { id: 9, status: 'DRAFT', winning_quote: 3, bid_evaluation: 12, justification: 'Recommended' };
  const actions: string[] = [];
  await page.route('**/solicitations/5/awards/**', async route => {
    if (route.request().method() !== 'POST') return route.fallback();
    const path = new URL(route.request().url()).pathname.replace(/^\/backend/, '');
    actions.push(path);
    return route.fulfill({ json: path.endsWith('finalize/') ? { ...draft, status: 'FINALIZED' } : draft });
  });
  await page.goto('/supplier-awards');
  await expect(page.getByText('Committee - Ann, Grace')).toBeVisible();
  await page.getByLabel('Review Lab reagents').click();
  await page.getByRole('button', { name: 'Approve supplier award' }).click();
  await expect(page.getByText('Awarded supplier')).toBeVisible();
  expect(actions).toEqual([awards, awards + '9/finalize/']);
});
