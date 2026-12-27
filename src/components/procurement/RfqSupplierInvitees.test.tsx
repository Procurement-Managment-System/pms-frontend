import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import { CurrentSessionContext } from '../../access/CurrentSessionContext.ts';
import { request } from '../../api/client.ts';
import type { SupplierInvitation } from '../../api/supplierInvitations.ts';
import { RfqSupplierInvitees } from './RfqSupplierInvitees.tsx';
import { rfqInviteeState } from './rfqInviteeState.ts';
import { PMS_PERMISSIONS } from '../../access/permissions.ts';

vi.mock('../../api/client.ts', async (original) => ({
  ...(await original<typeof import('../../api/client.ts')>()), request: vi.fn(),
}));

const mocked = vi.mocked(request);
const pending: SupplierInvitation = {
  id: 1, email: 'waiting@example.test', company_name: '', invited_by_name: 'Officer',
  solicitation: 42, status: 'PENDING', expires_at: '2026-12-03T12:00:00+03:00', email_sent_at: null,
  registered_supplier_status: null, rfq_invitation_status: null,
};
const registered = { ...pending, status: 'REGISTERED' as const };

function renderPanel(permissions: string[] = [PMS_PERMISSIONS.procurementManage], canInvite = true) {
  return render(
    <CurrentSessionContext.Provider value={{ id: '1', email: 'user@example.test', name: 'User', roles: [], permissions }}>
      <RfqSupplierInvitees solicitation={42} canInvite={canInvite} />
    </CurrentSessionContext.Provider>,
  );
}

beforeEach(() => {
  mocked.mockReset().mockImplementation(async (_url, options) => options?.method
    ? { ...pending, email: 'new@example.test', email_sent: true, link: 'https://portal.example.test/?supplierOnboarding=sample' }
    : { count: 1, next: null, previous: null, results: [pending] });
});

it('lists invitees by RFQ and submits a registration invitation for that RFQ', async () => {
  const user = userEvent.setup();
  renderPanel();
  expect(await screen.findByText('Waiting for registration')).toBeInTheDocument();
  expect(screen.getByText('They count towards the minimum only after Procurement approves them.')).toBeInTheDocument();
  expect(mocked).toHaveBeenCalledWith('/api/suppliers/invitations/?solicitation=42', expect.anything());
  await user.click(screen.getByRole('button', { name: 'Invite someone who is not registered yet' }));
  const dialog = within(screen.getByRole('dialog', { name: 'Invite Supplier' }));
  await user.type(dialog.getByLabelText(/Supplier email/), 'new@example.test');
  await user.click(dialog.getByRole('button', { name: 'Send invitation' }));
  expect(await dialog.findByText('Invitation emailed to new@example.test.')).toBeInTheDocument();
  expect(mocked).toHaveBeenCalledWith('/api/suppliers/invitations/', {
    method: 'POST', body: JSON.stringify({ email: 'new@example.test', solicitation: 42 }),
  });
});

it('only shows approved-and-invited when RFQ delivery was sent', () => {
  expect(rfqInviteeState({ ...registered, registered_supplier_status: 'PENDING' })).toBe('Registered and waiting for approval');
  expect(rfqInviteeState({ ...registered, registered_supplier_status: 'ACTIVE', rfq_invitation_status: 'SENT' })).toBe('Approved and invited');
  expect(rfqInviteeState({ ...registered, registered_supplier_status: 'ACTIVE', rfq_invitation_status: 'FAILED' })).toBe('Approved, email not sent');
  expect(rfqInviteeState({ ...registered, registered_supplier_status: 'ACTIVE' })).toBe('Approved, RFQ invitation not sent');
  expect(rfqInviteeState({ ...pending, status: 'EXPIRED' })).toBe('Expired');
  expect(rfqInviteeState({ ...pending, status: 'REVOKED' })).toBe('Revoked');
});

it('allows auditors to read and hides creation on closed RFQs', async () => {
  const { unmount } = renderPanel([PMS_PERMISSIONS.auditRead]);
  expect(await screen.findByText('Waiting for registration')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Invite someone/ })).not.toBeInTheDocument();
  unmount();
  renderPanel([PMS_PERMISSIONS.procurementManage], false);
  expect(await screen.findByText('Waiting for registration')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Invite someone/ })).not.toBeInTheDocument();
});
