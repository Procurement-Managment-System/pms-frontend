import { expect, test } from '@playwright/test';
import { freezeTime, mockApi, setTheme } from './support/mockApi.ts';

const token = 'example-committee-token';
const memberPath = `/api/evaluations/committee/${token}/`;
// Shaped like the server's answer: the declaration object is always sent, with declared_at null until declared.
const assignment = {
  id: 1, status: 'OPENED', member_name: 'Grace', link_expires_at: '2026-12-20T08:00:00Z', deadline: '2026-12-13T14:00:00Z',
  solicitation: { reference: 'RFQ-000005', title: 'Lab reagents', kind: 'RFQ', closing_at: '2026-11-10T10:00:00Z', instructions: '' },
  requisition: { id: 42, title: 'Lab reagents', required_date: '2026-12-18' }, technical_weight: '60.00', commercial_weight: '40.00',
  criteria: [
    { id: 1, section: 'technical', name: 'Meets the specification', weight: '100.00', guidance: '' },
    { id: 2, section: 'commercial', name: 'Price', weight: '100.00', guidance: '' },
  ],
  declaration: { status: 'none', details: '', declared_at: null },
  bidders: [{ id: 1, name: 'Medline Supplies' }, { id: 2, name: 'Prime Lab Equipment' }],
  quotes: [], scores: [], recommendation: null, submitted_at: null,
};
const quote = {
  id: 12, reference: 'QT-0012', supplier_name: 'Medline Supplies', amount: '9100000.00', currency: 'UGX', response: 'All in stock.',
  submitted_at: '2026-11-06T10:00:00Z', valid_until: null, delivery_days: 7, delivery_date: null, delivery_terms: '', payment_terms: 'Net 30', lines: [],
};
const secondQuote = {
  ...quote, id: 13, reference: 'QT-0013', supplier_name: 'Prime Lab Equipment', amount: '8750000.00',
  delivery_days: null, delivery_date: '2026-12-22',
};
const declared = { ...assignment, status: 'IN_PROGRESS', declaration: { status: 'none', details: '', declared_at: '2026-12-01T09:00:00Z' }, bidders: [], quotes: [quote, secondQuote] };

test('supplier identities precede conflict declaration and scoring shows delivery timing', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await freezeTime(page, '2026-12-10T10:00:00Z');
  await setTheme(page, 'light');
  await mockApi(page, { roles: [], overrides: { [memberPath]: assignment } });
  await page.route((url) => url.pathname.endsWith(`${memberPath}declaration/`), async (route) => {
    expect(route.request().method()).toBe('POST');
    expect(route.request().postDataJSON()).toEqual({ status: 'none', details: '' });
    return route.fulfill({ json: declared });
  });

  await page.goto(`/committee-evaluation/${token}`);
  await expect(page.getByRole('heading', { name: 'Suppliers who submitted bids' })).toBeVisible();
  await expect(page.getByText('Medline Supplies', { exact: true })).toBeVisible();
  await expect(page.getByText('Prime Lab Equipment', { exact: true })).toBeVisible();
  await expect(page.getByRole('radio')).toHaveCount(0);
  await expect(page.getByText('Supplier delivery:', { exact: false })).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath('01-suppliers.png'), fullPage: true });

  await page.getByRole('button', { name: 'Continue to declaration' }).click();
  const step = page.getByRole('heading', { name: 'Declare a conflict of interest' });
  await expect(step).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('02-conflict-declaration.png'), fullPage: true });

  await page.getByRole('radio', { name: /No, I have no link to them/ }).click();
  await page.getByRole('checkbox', { name: /I confirm this is true/ }).check();
  await page.getByRole('button', { name: 'Continue to scoring' }).click();

  await expect(page.getByLabel('Price score for Medline Supplies')).toBeVisible();
  await expect(step).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Requested delivery' })).toContainText(/18 Dec 2026/);
  await expect(page.getByText('Supplier delivery: 7 days')).toBeVisible();
  await expect(page.getByText(/Supplier delivery: By 22 Dec 2026/)).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('03-delivery-and-scoring.png'), fullPage: true });
  await page.getByRole('button', { name: 'View full bid from Medline Supplies' }).click();
  await expect(page.getByRole('dialog').getByText('Required delivery date')).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('04-bid-delivery-details.png'), fullPage: true });
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByText('Supplier delivery: 7 days')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Requested delivery' })).toBeVisible();
});
