import { expect, test } from '@playwright/test';
import { mockApi } from './support/mockApi.ts';

const token = 'example-committee-token';
const memberPath = `/api/evaluations/committee/${token}/`;
// Shaped like the server's answer: the declaration object is always sent, with declared_at null until declared.
const assignment = {
  id: 1, status: 'OPENED', member_name: 'Grace', link_expires_at: '2026-12-20T08:00:00Z', deadline: '2026-12-13T14:00:00Z',
  solicitation: { reference: 'RFQ-000005', title: 'Lab reagents', kind: 'RFQ', closing_at: '2026-11-10T10:00:00Z', instructions: '' },
  requisition: { id: 42, title: 'Lab reagents' }, technical_weight: '60.00', commercial_weight: '40.00',
  criteria: [
    { id: 1, section: 'technical', name: 'Meets the specification', weight: '100.00', guidance: '' },
    { id: 2, section: 'commercial', name: 'Price', weight: '100.00', guidance: '' },
  ],
  declaration: { status: 'none', details: '', declared_at: null },
  quotes: [], scores: [], recommendation: null, submitted_at: null,
};
const quote = {
  id: 12, reference: 'QT-0012', supplier_name: 'Medline Supplies', amount: '9100000.00', currency: 'UGX', response: 'All in stock.',
  submitted_at: '2026-11-06T10:00:00Z', valid_until: null, delivery_days: 7, delivery_date: null, delivery_terms: '', payment_terms: 'Net 30', lines: [],
};
const declared = { ...assignment, status: 'IN_PROGRESS', declaration: { status: 'none', details: '', declared_at: '2026-12-01T09:00:00Z' }, quotes: [quote] };

test('a committee member declares no conflict before the bids are shown', async ({ page }) => {
  await mockApi(page, { roles: [], overrides: { [memberPath]: assignment } });
  await page.route((url) => url.pathname.endsWith(`${memberPath}declaration/`), async (route) => {
    expect(route.request().method()).toBe('POST');
    expect(route.request().postDataJSON()).toEqual({ status: 'none', details: '' });
    return route.fulfill({ json: declared });
  });

  await page.goto(`/committee-evaluation/${token}`);
  const step = page.getByRole('heading', { name: 'Before you see the bids: any conflict of interest?' });
  await expect(step).toBeVisible();
  await expect(page.getByText('Medline Supplies')).toHaveCount(0);

  await page.getByRole('radio', { name: /No, I have no link to them/ }).click();
  await page.getByRole('checkbox', { name: /I confirm this is true/ }).check();
  await page.getByRole('button', { name: 'Continue to scoring' }).click();

  await expect(page.getByLabel('Price score for Medline Supplies')).toBeVisible();
  await expect(step).toHaveCount(0);
});
