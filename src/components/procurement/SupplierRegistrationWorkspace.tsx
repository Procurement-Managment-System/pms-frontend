import { useEffect, useState } from 'react';
import { useCurrentSessionUser } from '../../access/CurrentSessionContext.ts';
import {
  supplierInvitationsApi,
  type SupplierInvitationPage,
  type SupplierInvitationStatus,
} from '../../api/supplierInvitations.ts';
import { Button, FormField, SearchInput, Select } from '../../design-system/index.ts';
import { Pagination } from '../../design-system/data/Pagination.tsx';
import { formatDate } from '../../lib/format/date.ts';
import { SupplierInvitationDialog, type InvitationAction } from './SupplierInvitationDialog.tsx';
import { supplierInvitationAccess } from './supplierInvitationAccess.ts';

const statuses: Record<SupplierInvitationStatus, string> = {
  PENDING: 'Waiting',
  REGISTERED: 'Registered',
  EXPIRED: 'Expired',
  REVOKED: 'Revoked',
};
const pageSize = 20;

export function SupplierRegistrationWorkspace({ onSaved }: { onSaved: () => void }) {
  const user = useCurrentSessionUser();
  const access = supplierInvitationAccess(user?.roles ?? []);
  const [page, setPage] = useState(1);
  const [q, setQuery] = useState('');
  const [status, setStatus] = useState<SupplierInvitationStatus | ''>('');
  const [revision, setRevision] = useState(0);
  const [action, setAction] = useState<InvitationAction | null>(null);
  const [loaded, setLoaded] = useState<{ key: string; data?: SupplierInvitationPage; error?: string }>();
  const key = JSON.stringify([user?.id, page, q, status, revision]);
  const current = loaded?.key === key ? loaded : undefined;

  useEffect(() => {
    if (!access) return;
    const controller = new AbortController();
    void supplierInvitationsApi.list({ page, q, status: status || undefined }, controller.signal).then(
      (data) => { if (!controller.signal.aborted) setLoaded({ key, data }); },
      (reason: unknown) => {
        if (!controller.signal.aborted) setLoaded({
          key, error: reason instanceof Error ? reason.message : 'Could not load invitations. Try again.',
        });
      },
    );
    return () => controller.abort();
  }, [access, key, page, q, status]);

  if (!access) return <p>You do not have access to supplier invitations.</p>;

  return (
    <section className="grid min-w-0 gap-3">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="m-0 text-sm font-semibold text-content">Supplier invitations</h2>
        {access === 'write' && <Button onClick={() => setAction({ type: 'create' })}>Invite Supplier</Button>}
      </header>
      <div className="grid gap-2 sm:grid-cols-2">
        <FormField label="Search invitations">
          <SearchInput value={q} onValueChange={(value) => { setPage(1); setQuery(value); }} />
        </FormField>
        <FormField label="Invitation status">
          <Select value={status} onChange={(event) => {
            setPage(1);
            setStatus(event.target.value as SupplierInvitationStatus | '');
          }}>
            <option value="">All statuses</option>
            {Object.entries(statuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </Select>
        </FormField>
      </div>
      {!current && <p role="status">Loading invitations…</p>}
      {current?.error && <p role="alert">{current.error}</p>}
      {current?.data && (
        <>
          {current.data.results.length === 0 && <p>No invitations found.</p>}
          <ul className="grid gap-2 p-0">
            {current.data.results.map((invitation) => (
              <li key={invitation.id} className="grid min-w-0 gap-1 break-words rounded-lg border border-line p-3">
                <strong>{invitation.company_name || invitation.email}</strong>
                {invitation.company_name && <span>{invitation.email}</span>}
                <span>{statuses[invitation.status]}</span>
                <span>Expires {formatDate(invitation.expires_at)} (Kampala)</span>
                <span>Invited by {invitation.invited_by_name}</span>
                <span>{invitation.email_sent_at ? 'Email sent' : 'Email not sent'}</span>
                {access === 'write' && <div className="flex flex-wrap gap-2">
                  {['PENDING', 'EXPIRED'].includes(invitation.status) &&
                    <Button variant="outline" onClick={() => setAction({ type: 'resend', invitation })}>Resend</Button>}
                  {invitation.status === 'PENDING' &&
                    <Button variant="outline" onClick={() => setAction({ type: 'revoke', invitation })}>Revoke</Button>}
                </div>}
              </li>
            ))}
          </ul>
          <Pagination page={page} pageCount={Math.ceil(current.data.count / pageSize)}
            onPageChange={setPage} label="Invitation pages" />
        </>
      )}
      {action && access === 'write' && <SupplierInvitationDialog action={action}
        onClose={() => setAction(null)} onSaved={() => {
          setPage(1);
          setRevision((value) => value + 1);
          onSaved();
        }} />}
    </section>
  );
}
