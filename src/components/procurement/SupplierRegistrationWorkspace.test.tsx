import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CurrentSessionContext } from '../../access/CurrentSessionContext.ts';
import { ApiError, request } from '../../api/client.ts';
import { SupplierRegistrationWorkspace } from './SupplierRegistrationWorkspace.tsx';
import { supplierInvitationAccess } from './supplierInvitationAccess.ts';
import { PMS_PERMISSIONS } from '../../access/permissions.ts';

vi.mock('../../api/client.ts', async (original) => ({
  ...(await original<typeof import('../../api/client.ts')>()), request: vi.fn(),
}));
const mocked = vi.mocked(request);
const path = '/api/suppliers/invitations/';
const link = 'https://portal.example.test/?supplierOnboarding=example-token';
const invitation = {
  id: 42, email: 'office@example.test', company_name: 'School Supplies',
  invited_by_name: 'Procurement Officer', status: 'PENDING', expires_at: '2026-11-21T21:30:00Z',
  email_sent_at: null,
};

function openWorkspace(permissions: string[] = [PMS_PERMISSIONS.procurementManage]) {
  return render(
    <CurrentSessionContext.Provider value={{ id: '1', email: 'user@example.test', name: 'User', roles: [], permissions }}>
      <SupplierRegistrationWorkspace onSaved={vi.fn()} />
    </CurrentSessionContext.Provider>,
  );
}

describe('SupplierRegistrationWorkspace', () => {
  beforeEach(() => {
    mocked.mockReset().mockImplementation(async (url, options) => {
      if (!options?.method) return { count: 24, next: null, previous: null, results: [invitation] };
      if (url.endsWith('/revoke/')) return { ...invitation, status: 'REVOKED' };
      return { ...invitation, link, email_sent: url.endsWith('/resend/') };
    });
  });

  it('offers neither manual registration nor a locally generated link', async () => {
    openWorkspace();
    expect(await screen.findByText('School Supplies')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /register manually|generate link/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /register|invitation/i })).not.toBeInTheDocument();
  });

  it('filters and paginates using server queries and displays Kampala dates', async () => {
    const user = userEvent.setup();
    openWorkspace();
    expect(await screen.findByText('Expires 22 Nov 2026 (Kampala)')).toBeInTheDocument();
    expect(screen.getByText('Invited by Procurement Officer')).toBeInTheDocument();
    expect(screen.getByText('Email not sent')).toBeInTheDocument();
    await user.type(screen.getByRole('searchbox'), 'school');
    await user.selectOptions(screen.getByLabelText('Invitation status'), 'PENDING');
    await user.click(await screen.findByRole('button', { name: 'Next page' }));
    expect(mocked).toHaveBeenLastCalledWith(path + '?status=PENDING&q=school&page=2', expect.anything());
  });

  it('creates and copies the returned link on email failure and removes it on close', async () => {
    const user = userEvent.setup();
    openWorkspace();
    await user.click(screen.getByRole('button', { name: 'Invite Supplier' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Invite Supplier' }));
    await user.type(dialog.getByLabelText(/Supplier email/), 'office@example.test');
    await user.type(dialog.getByLabelText(/Company name/), 'School Supplies');
    await user.click(dialog.getByRole('button', { name: 'Send invitation' }));

    expect(await dialog.findByText('The email could not be sent. Copy the link and send it yourself.')).toBeInTheDocument();
    expect(mocked).toHaveBeenCalledWith(path, { method: 'POST', body: JSON.stringify({
      email: 'office@example.test', company_name: 'School Supplies',
    }) });
    expect(dialog.getByLabelText('Invitation link')).toHaveValue(link);
    await user.click(dialog.getByRole('button', { name: 'Copy link' }));
    expect(await navigator.clipboard.readText()).toBe(link);
    await user.click(dialog.getByRole('button', { name: 'Close', exact: true }));
    expect(screen.queryByLabelText('Invitation link')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Invite Supplier' }));
    expect(screen.queryByLabelText('Invitation link')).not.toBeInTheDocument();
  });

  it('confirms resend and revoke, showing the emailed link only inside the dialog', async () => {
    const user = userEvent.setup();
    openWorkspace();
    await user.click(await screen.findByRole('button', { name: 'Resend' }));
    const resend = within(screen.getByRole('dialog', { name: 'Resend invitation' }));
    expect(resend.getByText(/previous link will stop working/)).toBeInTheDocument();
    await user.click(resend.getByRole('button', { name: 'Resend invitation' }));
    expect(await resend.findByText('Invitation emailed to office@example.test.')).toBeInTheDocument();
    expect(mocked).toHaveBeenCalledWith(path + '42/resend/', { method: 'POST' });
    await user.click(resend.getByRole('button', { name: 'Close', exact: true }));

    await user.click(await screen.findByRole('button', { name: 'Revoke' }));
    const revoke = within(screen.getByRole('dialog', { name: 'Revoke invitation' }));
    expect(revoke.getByText(/no longer be able to use the link/)).toBeInTheDocument();
    await user.click(revoke.getByRole('button', { name: 'Revoke invitation' }));
    expect(mocked).toHaveBeenCalledWith(path + '42/revoke/', { method: 'POST' });
    expect(screen.queryByLabelText('Invitation link')).not.toBeInTheDocument();
  });

  it('shows a conflict message as returned by the server', async () => {
    const user = userEvent.setup();
    const message = 'A supplier or user already exists with this email.';
    mocked.mockImplementation(async (_url, options) => {
      if (options?.method) throw new ApiError(message, 409);
      return { count: 0, next: null, previous: null, results: [] };
    });
    openWorkspace();
    await user.click(screen.getByRole('button', { name: 'Invite Supplier' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Invite Supplier' }));
    await user.type(dialog.getByLabelText(/Supplier email/), 'office@example.test');
    await user.click(dialog.getByRole('button', { name: 'Send invitation' }));
    expect(await dialog.findByRole('alert')).toHaveTextContent(message);
    expect(dialog.queryByLabelText('Invitation link')).not.toBeInTheDocument();
  });

  it('lets auditors read with no invitations actions and denies unrelated roles', async () => {
    const { unmount } = openWorkspace([PMS_PERMISSIONS.auditRead, PMS_PERMISSIONS.procurementManage]);
    expect(await screen.findByText('School Supplies')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Invite Supplier|Resend|Revoke/ })).not.toBeInTheDocument();
    unmount();

    mocked.mockClear();
    openWorkspace([PMS_PERMISSIONS.financeAccess]);
    expect(screen.getByText(/do not have access/)).toBeInTheDocument();
    expect(mocked).not.toHaveBeenCalled();
    expect(supplierInvitationAccess({ permissions: [PMS_PERMISSIONS.storeManage] })).toBeNull();
    expect(supplierInvitationAccess({ permissions: [] })).toBeNull();
    expect(supplierInvitationAccess(null)).toBeNull();
    expect(supplierInvitationAccess({ permissions: [PMS_PERMISSIONS.procurementManage] })).toBe('write');
  });
});
