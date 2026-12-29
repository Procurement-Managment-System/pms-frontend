import { expect, test } from '@playwright/test';
import { mockApi } from './support/mockApi.ts';

const registrationToken = 'example-registration-token';
const email = 'supplier@example.test';
const link = `https://portal.example.test/?supplierOnboarding=${registrationToken}`;
const invitation = {
  id: 17, email, company_name: 'Example Supplies', invited_by_name: 'Procurement Officer',
  status: 'PENDING', expires_at: '2026-12-03T12:00:00+03:00', email_sent_at: null,
  solicitation: null, registered_supplier_status: null, rfq_invitation_status: null,
};
const emptyPage = { count: 0, next: null, previous: null, results: [] };

test('registration without a token explains that an invitation is required', async ({ page }) => {
  await mockApi(page, { roles: [] });
  const lookups: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.includes('/register/invitation/')) lookups.push(request.url());
  });
  await page.goto('/?supplierOnboarding');
  await expect(page.getByText('Supplier registration is by invitation only. Ask the procurement office to send you an invitation link.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Send verification code' })).toHaveCount(0);
  expect(lookups).toEqual([]);
});

test('registration with a token locks the email and clears the address bar', async ({ page }) => {
  await mockApi(page, {
    roles: [],
    overrides: {
      [`/api/suppliers/register/invitation/${registrationToken}/`]: { email, company_name: 'Example Supplies' },
    },
  });
  await page.goto(`/?supplierOnboarding=${registrationToken}`);
  const businessEmail = page.getByLabel('Business email');
  await expect(businessEmail).toHaveValue(email);
  await expect(businessEmail).toHaveAttribute('readonly', '');
  await expect(page).not.toHaveURL(new RegExp(registrationToken));
});

test('Procurement can create and copy an invitation when email fails', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await mockApi(page, {
    roles: ['Procurement Officer'],
    permissions: ['pms.procurement.manage'],
    overrides: { '/api/suppliers/invitations/': emptyPage },
  });
  await page.route('**/api/suppliers/invitations/', async (route) => {
    if (route.request().method() !== 'POST') return route.fallback();
    expect(route.request().postDataJSON()).toEqual({ email, company_name: 'Example Supplies' });
    return route.fulfill({ status: 201, json: { ...invitation, email_sent: false, link } });
  });

  await page.goto('/supplier-management');
  await page.getByRole('tab', { name: 'Registration', exact: true }).click();
  await page.getByRole('button', { name: 'Invite Supplier', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Invite Supplier' });
  await dialog.getByLabel(/Supplier email/).fill(email);
  await dialog.getByLabel(/Company name/).fill('Example Supplies');
  await dialog.getByRole('button', { name: 'Send invitation' }).click();
  await expect(dialog.getByText('The email could not be sent. Copy the link and send it yourself.')).toBeVisible();
  await expect(dialog.getByLabel('Invitation link')).toHaveValue(link);
  await dialog.getByRole('button', { name: 'Copy link' }).click();
  await expect(dialog.getByText('Link copied.')).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(link);
  await dialog.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(page.getByLabel('Invitation link')).toHaveCount(0);
});

test('a saved RFQ lists and labels invitees without changing the supplier selector', async ({ page }) => {
  const rfq = {
    id: 42, requisition: 7, requisition_title: 'Classroom supplies', reference: 'RFQ-000042',
    title: 'Classroom supplies RFQ', kind: 'RFQ', instructions: 'Deliver to school.',
    closing_at: '2027-12-03T12:00:00+03:00', status: 'DRAFT', effective_status: 'DRAFT', invitations: [],
  };
  await mockApi(page, {
    roles: ['Procurement Officer'],
    permissions: ['pms.procurement.manage'],
    overrides: {
      '/api/requisitions/solicitations/options/': { minimum_suppliers: 3 },
      '/api/requisitions/solicitations/': [rfq],
      '/api/requisitions/': [],
      '/api/suppliers/invitations/': {
        ...emptyPage, count: 2, results: [
          { ...invitation, solicitation: 42 },
          { ...invitation, id: 18, email: 'pending@example.test', company_name: 'Registered Supplies',
            solicitation: 42, status: 'REGISTERED', registered_supplier_status: 'PENDING' },
        ],
      },
    },
  });

  await page.goto('/sourcing-and-rfqs');
  await page.getByRole('tab', { name: 'RFQs / RFPs' }).click();
  const lookup = page.waitForRequest((request) => {
    const url = new URL(request.url());
    return url.pathname.endsWith('/api/suppliers/invitations/') && url.searchParams.get('solicitation') === '42';
  });
  await page.getByRole('button', { name: 'Continue draft' }).click();
  await lookup;
  await expect(page.getByText('Waiting for registration')).toBeVisible();
  await expect(page.getByText('Registered and waiting for approval')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Invite someone who is not registered yet' })).toBeVisible();
  await expect(page.getByText('They count towards the minimum only after Procurement approves them.')).toBeVisible();
  await expect(page.getByRole('heading', { name: /Suppliers to invite/ })).toBeVisible();
});
