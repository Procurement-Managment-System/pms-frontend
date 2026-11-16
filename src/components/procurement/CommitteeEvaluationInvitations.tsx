import { useEffect, useState, type FormEvent } from 'react';
import { LuCheck, LuClipboard, LuMail, LuRefreshCw, LuShield, LuX } from 'react-icons/lu';
import {
  evaluationsApi,
  type CommitteeCriteria,
  type CommitteeInvitationRecord,
  type ProcurementSolicitationRecord,
  type SupplierQuoteRecord,
} from '../../api/procurement/evaluations.ts';

type Props = {
  solicitation: ProcurementSolicitationRecord | null;
  quotes: SupplierQuoteRecord[];
  criteria: CommitteeCriteria;
};

export function CommitteeEvaluationInvitations({ solicitation, quotes, criteria }: Props) {
  const [invitations, setInvitations] = useState<CommitteeInvitationRecord[]>([]);
  const [reviewerName, setReviewerName] = useState('');
  const [reviewerEmail, setReviewerEmail] = useState('');
  const [selectedQuoteIds, setSelectedQuoteIds] = useState<number[]>([]);
  const [expiresInDays, setExpiresInDays] = useState(7);
  const [createdInvitation, setCreatedInvitation] = useState<CommitteeInvitationRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function load(signal?: AbortSignal) {
    if (!solicitation) {
      setInvitations([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const data = await evaluationsApi.listCommitteeInvitations(solicitation.id, signal);
      if (!signal?.aborted) setInvitations(data);
    } catch (reason) {
      if (!signal?.aborted) setError(reason instanceof Error ? reason.message : 'Invitations could not be loaded.');
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    setCreatedInvitation(null);
    setSelectedQuoteIds([]);
    void load(controller.signal);
    return () => controller.abort();
  }, [solicitation?.id]);

  async function createInvitation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!solicitation || !selectedQuoteIds.length) return;
    setSaving(true);
    setError('');
    setNotice('');
    setCreatedInvitation(null);
    try {
      const created = await evaluationsApi.createCommitteeInvitation({
        solicitation: solicitation.id,
        reviewer_name: reviewerName.trim(),
        reviewer_email: reviewerEmail.trim(),
        quote_ids: selectedQuoteIds,
        expires_in_days: expiresInDays,
        criteria,
      });
      setCreatedInvitation(created);
      setInvitations((current) => [created, ...current]);
      setReviewerName('');
      setReviewerEmail('');
      setSelectedQuoteIds([]);
      setNotice(created.delivery_status === 'SENT'
        ? 'Invitation email sent. Keep the link below available in case the reviewer needs it.'
        : 'Invitation created, but email delivery failed. Copy the link below and share it securely.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The committee invitation could not be created.');
    } finally {
      setSaving(false);
    }
  }

  async function copyLink() {
    if (!createdInvitation?.access_url) return;
    try {
      await navigator.clipboard.writeText(createdInvitation.access_url);
      setNotice('Private evaluation link copied. Share it only with the named reviewer.');
    } catch {
      setError('Clipboard access was blocked. Select and copy the link shown below.');
    }
  }

  async function revoke(invitation: CommitteeInvitationRecord) {
    setError('');
    try {
      const updated = await evaluationsApi.revokeCommitteeInvitation(invitation.id);
      setInvitations((current) => current.map((item) => item.id === updated.id ? updated : item));
      setNotice(`Access for ${invitation.reviewer_name} has been revoked.`);
      if (createdInvitation?.id === updated.id) setCreatedInvitation(null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The invitation could not be revoked.');
    }
  }

  if (!solicitation) {
    return <section className="rounded-xl border border-line bg-panel p-5"><h3 className="m-0 text-base font-bold">Committee access</h3><p className="mb-0 mt-2 text-sm text-muted">Committee links are available after a solicitation closes and supplier quotes can be reviewed.</p></section>;
  }

  const allCriteriaReady = criteria.technical.length > 0 && criteria.financial.length > 0
    && criteria.technical.every((item) => item.name.trim() && item.weight !== '')
    && criteria.financial.every((item) => item.name.trim() && item.weight !== '')
    && Math.abs(criteria.technical.reduce((sum, item) => sum + Number(item.weight), 0) - 100) < 0.001
    && Math.abs(criteria.financial.reduce((sum, item) => sum + Number(item.weight), 0) - 100) < 0.001
    && Math.abs(Number(criteria.technical_weight) + Number(criteria.financial_weight) - 100) < 0.001;

  return (
    <div className="space-y-4">
      {error && <p role="alert" className="m-0 rounded-lg border border-rose-300 bg-rose-50 p-3 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200">{error}</p>}
      {notice && <p role="status" className="m-0 flex items-center gap-2 rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200"><LuCheck size={16}/>{notice}</p>}

      {createdInvitation?.access_url && <section className="rounded-xl border border-accent/40 bg-accent/5 p-4" aria-label="New committee invitation link">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="m-0 text-base font-bold">Reviewer link ready</h3><p className="mb-0 mt-1 text-sm text-muted">This one-time link is assigned to {createdInvitation.reviewer_name} and grants access only to their selected quote(s).</p></div><button type="button" onClick={() => void copyLink()} className="inline-flex items-center gap-2 rounded-lg bg-accent px-3 py-2 text-sm font-bold text-white"><LuClipboard size={16}/>Copy link</button></div>
        <input aria-label="Private reviewer link" readOnly value={createdInvitation.access_url} onFocus={(event) => event.currentTarget.select()} className="mt-3 w-full rounded-lg border border-line bg-panel p-3 text-sm text-content" />
        <p className="mb-0 mt-2 text-xs text-muted">Expires {new Intl.DateTimeFormat('en-UG', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(createdInvitation.expires_at))}. The raw link is shown only now; it is not stored for later retrieval.</p>
      </section>}

      <section className="rounded-xl border border-line bg-panel p-4 sm:p-5">
        <div className="mb-4 flex items-start gap-3"><span className="rounded-lg bg-accent/10 p-2 text-accent"><LuShield size={18}/></span><div><h3 className="m-0 text-base font-bold">Invite an evaluation committee member</h3><p className="mb-0 mt-1 text-sm text-muted">{solicitation.reference}: choose only the supplier quote(s) this reviewer is assigned to score.</p></div></div>
        {!allCriteriaReady && <p role="status" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">Complete the Technical and Financial criteria tabs with named criteria and weights totalling 100% each, and set section weights totalling 100%, before creating reviewer links.</p>}
        <form onSubmit={(event) => void createInvitation(event)} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm font-semibold">Reviewer name<input required maxLength={255} value={reviewerName} onChange={(event) => setReviewerName(event.target.value)} className="mt-1 block w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-sm font-normal" /></label>
            <label className="block text-sm font-semibold">Reviewer email<input required type="email" value={reviewerEmail} onChange={(event) => setReviewerEmail(event.target.value)} className="mt-1 block w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-sm font-normal" /></label>
          </div>
          <fieldset className="space-y-2"><legend className="mb-2 text-sm font-semibold">Assigned supplier quote(s)</legend>{quotes.length ? quotes.map((quote) => <label key={quote.id} className="flex cursor-pointer items-start gap-3 rounded-lg border border-line bg-surface p-3 text-sm"><input type="checkbox" checked={selectedQuoteIds.includes(quote.id)} onChange={(event) => setSelectedQuoteIds((current) => event.target.checked ? [...current, quote.id] : current.filter((id) => id !== quote.id))} className="mt-0.5 accent-[var(--accent)]"/><span><strong>{quote.supplier_name}</strong><span className="ml-2 text-xs text-muted">{quote.currency} {Number(quote.amount).toLocaleString('en-UG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span><span className="mt-1 block text-xs text-muted">{quote.response}</span></span></label>) : <p className="rounded-lg bg-surface p-3 text-sm text-muted">No supplier quotes are available for this closed solicitation.</p>}</fieldset>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm font-semibold">Link validity<select value={expiresInDays} onChange={(event) => setExpiresInDays(Number(event.target.value))} className="mt-1 block w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-sm font-normal"><option value={3}>3 days</option><option value={7}>7 days</option><option value={14}>14 days</option><option value={30}>30 days</option></select></label>
            <div className="self-end rounded-lg bg-surface p-3 text-xs text-muted"><LuMail className="mr-1 inline" size={14}/>Invitation emails include only the private review link and assigned supplier names.</div>
          </div>
          <button type="submit" disabled={saving || loading || !quotes.length || !selectedQuoteIds.length || !allCriteriaReady} className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"><LuMail size={16}/>{saving ? 'Creating and emailing…' : 'Create invitation and email reviewer'}</button>
        </form>
      </section>

      <section className="rounded-xl border border-line bg-panel p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between gap-3"><div><h3 className="m-0 text-base font-bold">Reviewer invitations</h3><p className="mb-0 mt-1 text-sm text-muted">Links can be revoked at any time.</p></div><button type="button" onClick={() => void load()} disabled={loading} aria-label="Refresh invitations" className="rounded-lg border border-line p-2 text-content hover:bg-surface disabled:opacity-50"><LuRefreshCw size={16}/></button></div>
        {loading ? <p className="text-sm text-muted">Loading invitations…</p> : invitations.length ? <ul className="m-0 divide-y divide-line p-0">{invitations.map((invitation) => <li key={invitation.id} className="flex flex-wrap items-start justify-between gap-3 py-3"><div><strong className="text-sm">{invitation.reviewer_name}</strong><span className="ml-2 text-xs text-muted">{invitation.reviewer_email}</span><p className="mb-0 mt-1 text-xs text-muted">Assigned to: {invitation.quote_assignments.map((item) => item.supplier_name).join(', ')} · {invitation.status} · email {invitation.delivery_status.toLowerCase()}{invitation.declaration_status ? ` · declaration ${invitation.declaration_status}` : ''}</p><p className="mb-0 mt-1 text-xs text-muted">Expires {new Intl.DateTimeFormat('en-UG', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(invitation.expires_at))}</p>{invitation.quote_assignments.some((item) => item.evaluation) && <ul className="mt-2 space-y-1 p-0">{invitation.quote_assignments.filter((item) => item.evaluation).map((item) => <li key={item.quote_id} className="rounded-md bg-surface px-2.5 py-2 text-xs"><strong>{item.supplier_name}</strong> · overall {item.evaluation!.overall_score}/100 · technical {item.evaluation!.technical_score} · financial {item.evaluation!.financial_score} · {item.evaluation!.recommendation}</li>)}</ul>}{invitation.delivery_error && <p className="mb-0 mt-1 text-xs text-amber-700 dark:text-amber-300">{invitation.delivery_error}</p>}</div>{invitation.status === 'open' && <button type="button" onClick={() => void revoke(invitation)} className="inline-flex items-center gap-1 rounded-md border border-line px-2 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-950/30"><LuX size={14}/>Revoke access</button>}</li>)}</ul> : <p className="rounded-lg bg-surface p-4 text-sm text-muted">No committee invitations have been created for this solicitation yet.</p>}
      </section>
    </div>
  );
}
