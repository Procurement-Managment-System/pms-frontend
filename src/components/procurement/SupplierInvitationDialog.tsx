import { useRef, useState, type FormEvent } from 'react';
import {
  supplierInvitationsApi,
  type IssuedSupplierInvitation,
  type SupplierInvitation,
} from '../../api/supplierInvitations.ts';
import { Button, Dialog, FormField, Input } from '../../design-system/index.ts';

export type InvitationAction =
  | { type: 'create'; solicitation?: number }
  | { type: 'resend' | 'revoke'; invitation: SupplierInvitation };

export function SupplierInvitationDialog({ action, onClose, onSaved }: {
  action: InvitationAction;
  onClose: () => void;
  onSaved: () => void;
}) {
  const submitting = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [issued, setIssued] = useState<IssuedSupplierInvitation | null>(null);
  const [copyNotice, setCopyNotice] = useState('');
  const title = action.type === 'create' ? 'Invite Supplier' : action.type === 'resend' ? 'Resend invitation' : 'Revoke invitation';
  const verb = action.type === 'create' ? 'Send invitation' : title;

  function close() {
    if (!submitting.current) onClose();
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setError('');
    try {
      if (action.type === 'create') {
        const data = new FormData(event.currentTarget);
        const email = String(data.get('email') ?? '').trim();
        const name = String(data.get('company_name') ?? '').trim();
        setIssued(await supplierInvitationsApi.create({
          email, ...(name ? { company_name: name } : {}),
          ...(action.solicitation === undefined ? {} : { solicitation: action.solicitation }),
        }));
      } else if (action.type === 'resend') {
        setIssued(await supplierInvitationsApi.resend(action.invitation.id));
      } else {
        await supplierInvitationsApi.revoke(action.invitation.id);
        onClose();
      }
      onSaved();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not save the invitation. Try again.');
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  async function copy(link: string) {
    try {
      await navigator.clipboard.writeText(link);
      setCopyNotice('Link copied.');
    } catch {
      setCopyNotice('Could not copy the link. Select and copy it manually.');
    }
  }

  return (
    <Dialog open title={title} onClose={close} closeLabel="Close invitation">
      {issued ? (
        <div className="grid gap-3">
          <p role="status" className="break-words">
            {issued.email_sent ? `Invitation emailed to ${issued.email}.` :
              'The email could not be sent. Copy the link and send it yourself.'}
          </p>
          <FormField label="Invitation link">
            <Input value={issued.link} readOnly />
          </FormField>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => void copy(issued.link)}>Copy link</Button>
            <Button variant="outline" onClick={close}>Close</Button>
          </div>
          {copyNotice && <p role="status">{copyNotice}</p>}
        </div>
      ) : (
        <form className="grid gap-3" onSubmit={(event) => void save(event)}>
          {action.type === 'create' ? (
            <>
              <FormField label="Supplier email" required disabled={busy}>
                <Input name="email" type="email" required maxLength={254} autoComplete="email" />
              </FormField>
              <FormField label="Company name (optional)" disabled={busy}>
                <Input name="company_name" maxLength={255} autoComplete="organization" />
              </FormField>
            </>
          ) : (
            <p className="break-words">
              {action.type === 'resend'
                ? `Send a new link to ${action.invitation.email}? The previous link will stop working.`
                : `Revoke the invitation for ${action.invitation.email}? They will no longer be able to use the link.`}
            </p>
          )}
          {error && <p role="alert">{error}</p>}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" loading={busy} disabled={busy}>{verb}</Button>
            <Button type="button" variant="outline" onClick={close} disabled={busy}>Cancel</Button>
          </div>
        </form>
      )}
    </Dialog>
  );
}
