import { useEffect, useState } from 'react';
import { useCurrentSessionUser } from '../../access/CurrentSessionContext.ts';
import {
  supplierInvitationsApi,
  type SupplierInvitationPage,
} from '../../api/supplierInvitations.ts';
import { Button } from '../../design-system/index.ts';
import { SupplierInvitationDialog } from './SupplierInvitationDialog.tsx';
import { rfqInviteeState } from './rfqInviteeState.ts';
import { supplierInvitationAccess } from './supplierInvitationAccess.ts';

export function RfqSupplierInvitees({ solicitation, canInvite }: {
  solicitation: number;
  canInvite: boolean;
}) {
  const user = useCurrentSessionUser();
  const access = supplierInvitationAccess(user?.roles ?? []);
  const [inviting, setInviting] = useState(false);
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [loaded, setLoaded] = useState<{ key: string; data?: SupplierInvitationPage; error?: string }>();
  const key = JSON.stringify([user?.id, solicitation, page, revision]);
  const current = loaded?.key === key ? loaded : undefined;

  useEffect(() => {
    if (!access) return;
    const controller = new AbortController();
    void supplierInvitationsApi.list({ solicitation, page }, controller.signal).then(
      (data) => { if (!controller.signal.aborted) setLoaded({ key, data }); },
      (reason: unknown) => {
        if (!controller.signal.aborted) setLoaded({
          key, error: reason instanceof Error ? reason.message : 'Could not load RFQ invitees. Try again.',
        });
      },
    );
    return () => controller.abort();
  }, [access, key, solicitation, page]);

  if (!access) return null;

  return (
    <section className="grid min-w-0 gap-2 py-3">
      <h4 className="m-0 text-sm font-semibold">Supplier registration invitations</h4>
      <p>They count towards the minimum only after Procurement approves them.</p>
      {access === 'write' && canInvite && (
        <Button className="max-w-full self-start whitespace-normal" onClick={() => setInviting(true)}>
          Invite someone who is not registered yet
        </Button>
      )}
      {!current && <p role="status">Loading invitees…</p>}
      {current?.error && <p role="alert">{current.error}</p>}
      {current?.data && (
        <>
          {current.data.results.length === 0 && <p>No registration invitations for this RFQ.</p>}
          <ul className="grid gap-2 p-0">
            {current.data.results.map((invitation) => (
              <li key={invitation.id} className="min-w-0 break-words rounded-lg border border-line p-2">
                <strong>{invitation.company_name || invitation.email}</strong>
                {invitation.company_name && <div>{invitation.email}</div>}
                <div>{rfqInviteeState(invitation)}</div>
              </li>
            ))}
          </ul>
          {(current.data.previous || current.data.next) && (
            <nav className="flex flex-wrap gap-2" aria-label="RFQ invitee pages">
              <Button variant="outline" disabled={!current.data.previous} onClick={() => setPage(page - 1)}>Previous page</Button>
              <Button variant="outline" disabled={!current.data.next} onClick={() => setPage(page + 1)}>Next page</Button>
            </nav>
          )}
        </>
      )}
      {inviting && access === 'write' && canInvite && (
        <SupplierInvitationDialog action={{ type: 'create', solicitation }} onClose={() => setInviting(false)}
          onSaved={() => { setPage(1); setRevision((value) => value + 1); }} />
      )}
    </section>
  );
}
