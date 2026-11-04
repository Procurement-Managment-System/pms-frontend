import { useEffect, useState, type FormEvent } from 'react';
import { LuCheck, LuClipboard, LuClock3, LuExternalLink, LuLink2, LuRefreshCw, LuTriangleAlert } from 'react-icons/lu';
import { externalApprovalsApi, type ExternalApprovalDecision, type ExternalApprovalLinkRecord } from '../api/procurement/externalApprovals.ts';
import { requisitionsApi, type RequisitionRecord } from '../api/requisitions/requisitions.ts';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';

const dateFormat = new Intl.DateTimeFormat('en-UG', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

function localDateTime(daysFromNow = 7) {
  const date = new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000);
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
}

function displayDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : dateFormat.format(date);
}

function approvalUrl(token: string) {
  return new URL(`/external-approval/${encodeURIComponent(token)}`, window.location.origin).toString();
}

function linkState(link: ExternalApprovalLinkRecord) {
  if (link.is_used) return link.decision === 'approved' ? 'Approved' : link.decision === 'rejected' ? 'Rejected' : 'Used';
  return link.is_expired ? 'Expired' : 'Awaiting decision';
}

export function ExternalApprovalsPage() {
  const [requisitions, setRequisitions] = useState<RequisitionRecord[]>([]);
  const [links, setLinks] = useState<ExternalApprovalLinkRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [createdLink, setCreatedLink] = useState<ExternalApprovalLinkRecord | null>(null);
  const [requisitionId, setRequisitionId] = useState('');
  const [approverName, setApproverName] = useState('');
  const [approverEmail, setApproverEmail] = useState('');
  const [expiresAt, setExpiresAt] = useState(() => localDateTime());

  async function load(signal?: AbortSignal) {
    setLoading(true); setError('');
    const [linkResult, requisitionResult] = await Promise.allSettled([
      externalApprovalsApi.list(signal),
      requisitionsApi.listAll(signal),
    ]);
    if (signal?.aborted) return;
    if (linkResult.status === 'fulfilled') setLinks(linkResult.value);
    else setError(linkResult.reason instanceof Error ? linkResult.reason.message : 'Approval links could not be loaded.');
    if (requisitionResult.status === 'fulfilled') {
      const pending = requisitionResult.value.filter((item) => item.status === 'SUBMITTED');
      setRequisitions(pending);
      setRequisitionId((current) => current && pending.some((item) => String(item.id) === current) ? current : pending[0] ? String(pending[0].id) : '');
    } else setError((current) => [current, requisitionResult.reason instanceof Error ? requisitionResult.reason.message : 'Requisitions could not be loaded.'].filter(Boolean).join(' '));
    setLoading(false);
  }

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, []);

  async function createLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true); setError(''); setNotice(''); setCreatedLink(null);
    try {
      const link = await externalApprovalsApi.create({
        requisition: Number(requisitionId),
        approver_email: approverEmail.trim(),
        approver_name: approverName.trim(),
        expires_at: new Date(expiresAt).toISOString(),
      });
      setLinks((current) => [link, ...current.filter((item) => item.id !== link.id)]);
      setCreatedLink(link);
      setNotice('Secure approval link created. Copy it and send it to the named approver.');
      setApproverName(''); setApproverEmail(''); setExpiresAt(localDateTime());
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The approval link could not be created.');
    } finally { setSaving(false); }
  }

  async function copyLink(link: ExternalApprovalLinkRecord) {
    try {
      await navigator.clipboard.writeText(approvalUrl(link.token));
      setNotice('Approval link copied to clipboard.');
    } catch {
      setError('Clipboard access was blocked. Open the link below and copy it from the address bar.');
    }
  }

  return (
    <DashboardPageLayout
      eyebrow="Procurement · Approvals"
      title="External approval links"
      description="Generate a time-limited link for an external approver to review a submitted requisition and record a decision."
      controls={<button type="button" onClick={() => void load()} disabled={loading} className="inline-flex items-center gap-2 rounded-lg border border-line bg-panel px-3 py-2 text-sm font-semibold text-content hover:bg-surface disabled:opacity-60"><LuRefreshCw size={16} />Refresh</button>}
    >
      {error && <p role="alert" className="m-0 rounded-xl border border-rose-300 bg-rose-50 p-3 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200">{error}</p>}
      {notice && <p role="status" className="m-0 flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200"><LuCheck size={17} />{notice}</p>}

      {createdLink && <section className="rounded-xl border border-accent/40 bg-accent/5 p-4" aria-label="New approval link">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="m-0 text-base font-bold">Link ready to share</h2><p className="mb-0 mt-1 text-sm text-muted">This link grants access to one approval action. Share it only with {createdLink.approver_email}.</p></div><button type="button" onClick={() => void copyLink(createdLink)} className="inline-flex items-center gap-2 rounded-lg bg-accent px-3 py-2 text-sm font-bold text-white"><LuClipboard size={16} />Copy secure link</button></div>
        <a href={approvalUrl(createdLink.token)} target="_blank" rel="noreferrer" className="mt-3 block break-all rounded-lg border border-line bg-panel p-3 text-sm text-accent underline">{approvalUrl(createdLink.token)} <LuExternalLink className="inline" size={14} /></a>
        <p className="mb-0 mt-2 text-xs text-muted">Expires {displayDate(createdLink.expires_at)}. Email delivery isn’t configured in this screen; send the copied link through your approved channel.</p>
      </section>}

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(310px,0.85fr)_minmax(0,1.5fr)]">
        <section className="rounded-xl border border-line bg-panel p-4 sm:p-5">
          <div className="mb-4 flex items-start gap-3"><span className="rounded-lg bg-accent/10 p-2 text-accent"><LuLink2 size={20} /></span><div><h2 className="m-0 text-base font-bold">Create an approval link</h2><p className="mb-0 mt-1 text-sm text-muted">Choose a submitted request and name the approver.</p></div></div>
          {loading ? <p className="text-sm text-muted">Loading requests…</p> : requisitions.length === 0 ? <div className="rounded-lg bg-surface p-4 text-sm text-muted">There are no submitted requisitions available for external approval.</div> : <form onSubmit={(event) => void createLink(event)} className="space-y-4">
            <label className="block text-sm font-semibold" htmlFor="external-requisition">Requisition<select id="external-requisition" value={requisitionId} onChange={(event) => setRequisitionId(event.target.value)} required className="mt-1.5 block w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-sm font-normal text-content outline-none focus:border-accent">{requisitions.map((item) => <option key={item.id} value={item.id}>REQ-{String(item.id).padStart(4, '0')} · {item.title}</option>)}</select></label>
            <label className="block text-sm font-semibold" htmlFor="external-approver-name">Approver name<input id="external-approver-name" value={approverName} onChange={(event) => setApproverName(event.target.value)} maxLength={255} placeholder="Full name" className="mt-1.5 block w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-sm font-normal text-content outline-none focus:border-accent" /></label>
            <label className="block text-sm font-semibold" htmlFor="external-approver-email">Approver email<input id="external-approver-email" type="email" required value={approverEmail} onChange={(event) => setApproverEmail(event.target.value)} placeholder="name@example.com" className="mt-1.5 block w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-sm font-normal text-content outline-none focus:border-accent" /></label>
            <label className="block text-sm font-semibold" htmlFor="external-link-expiry">Link expires<input id="external-link-expiry" type="datetime-local" required min={localDateTime(0)} value={expiresAt} onChange={(event) => setExpiresAt(event.target.value)} className="mt-1.5 block w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-sm font-normal text-content outline-none focus:border-accent" /></label>
            <p className="m-0 flex items-start gap-2 text-xs text-muted"><LuTriangleAlert className="mt-0.5 shrink-0 text-amber-600" size={15} />Anyone with this link can submit the decision. Confirm the email address before sharing.</p>
            <button type="submit" disabled={saving || !requisitionId} className="w-full rounded-lg bg-accent px-4 py-2.5 text-sm font-bold text-white hover:opacity-90 disabled:opacity-60">{saving ? 'Creating link…' : 'Generate secure link'}</button>
          </form>}
        </section>

        <section className="rounded-xl border border-line bg-panel p-4 sm:p-5">
          <div className="mb-4 flex items-center justify-between gap-3"><div><h2 className="m-0 text-base font-bold">Generated links</h2><p className="mb-0 mt-1 text-sm text-muted">Status and expiry for external decisions</p></div><span className="rounded-full bg-surface px-2.5 py-1 text-xs font-semibold text-muted">{links.length}</span></div>
          {loading ? <p className="py-8 text-center text-sm text-muted">Loading approval links…</p> : links.length === 0 ? <p className="rounded-lg bg-surface px-4 py-10 text-center text-sm text-muted">No external approval links have been generated.</p> : <div className="overflow-x-auto"><table className="w-full min-w-[620px] border-collapse text-left text-sm"><thead><tr className="border-b border-line text-xs uppercase tracking-wide text-muted"><th className="px-3 py-3 font-semibold">Requisition / approver</th><th className="px-3 py-3 font-semibold">Status</th><th className="px-3 py-3 font-semibold">Expires</th><th className="px-3 py-3 text-right font-semibold">Link</th></tr></thead><tbody>{links.map((link) => <tr key={link.id} className="border-b border-line last:border-0"><td className="px-3 py-3"><p className="m-0 font-semibold">REQ-{String(link.requisition).padStart(4, '0')} · {link.requisition_title}</p><p className="mb-0 mt-1 text-xs text-muted">{link.approver_name || 'External approver'} · {link.approver_email}</p>{link.decision_reason && <p className="mb-0 mt-1 max-w-md text-xs text-muted">Reason: {link.decision_reason}</p>}</td><td className="px-3 py-3"><span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${link.is_active ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300' : link.decision === 'approved' ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300' : link.is_expired ? 'bg-slate-500/10 text-muted' : 'bg-rose-500/10 text-rose-700 dark:text-rose-300'}`}><LuClock3 size={13} />{linkState(link)}</span>{link.decision && <span className="mt-1 block text-xs capitalize text-muted">Decision: {link.decision}</span>}</td><td className="px-3 py-3 text-xs text-muted">{displayDate(link.expires_at)}</td><td className="px-3 py-3 text-right"><button type="button" onClick={() => void copyLink(link)} disabled={!link.is_active} className="rounded-lg border border-line px-2.5 py-1.5 text-xs font-semibold text-content hover:border-accent disabled:cursor-not-allowed disabled:opacity-40">Copy</button></td></tr>)}</tbody></table></div>}
        </section>
      </div>
    </DashboardPageLayout>
  );
}

export function ExternalApprovalReviewPage({ token }: { token: string }) {
  const [review, setReview] = useState<Awaited<ReturnType<typeof externalApprovalsApi.review>> | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState<ExternalApprovalDecision | null>(null);
  const [reason, setReason] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    externalApprovalsApi.review(token, controller.signal)
      .then((result) => { if (!controller.signal.aborted) setReview(result); })
      .catch((cause: unknown) => { if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'This approval link could not be verified.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [token]);

  const expired = review?.is_expired ?? false;
  const used = review?.is_used ?? false;
  const unavailable = expired || used;

  async function decide(decision: ExternalApprovalDecision) {
    setSaving(true); setError('');
    try {
      await externalApprovalsApi.decide(token, decision, reason.trim());
      setSubmitted(decision);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Your decision could not be submitted.');
    } finally { setSaving(false); }
  }

  const request = review?.requisition;
  return <main className="min-h-screen bg-surface px-4 py-10 text-content sm:px-6">
    <div className="mx-auto max-w-3xl space-y-5">
      <header className="rounded-2xl border border-line bg-panel p-5 sm:p-7"><p className="mb-1 text-xs font-bold uppercase tracking-[0.16em] text-accent">GreenHill · External approval</p><h1 className="m-0 text-2xl font-bold">Requisition review</h1><p className="mb-0 mt-2 text-sm text-muted">This secure link is intended for {review?.approver_name || review?.approver_email || 'the invited approver'}.</p></header>
      {loading ? <section className="rounded-xl border border-line bg-panel p-8 text-center text-sm text-muted">Verifying your approval link…</section> : error && !review ? <section role="alert" className="rounded-xl border border-rose-300 bg-rose-50 p-5 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200"><h2 className="m-0 text-base font-bold">We can’t open this approval link</h2><p className="mb-0 mt-2">{error}</p></section> : request ? <>
        <section className="rounded-xl border border-line bg-panel p-5 sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="mb-1 text-xs font-semibold text-accent">REQ-{String(request.id).padStart(4, '0')} · {request.department_name || 'Department'}</p><h2 className="m-0 text-xl font-bold">{request.title}</h2><p className="mb-0 mt-2 text-sm text-muted">Requested by {request.requester_name || 'GreenHill staff'} · {request.status_display || request.status}</p></div><div className="rounded-lg bg-surface px-3 py-2 text-sm"><span className="block text-xs text-muted">Link expires</span><strong>{displayDate(review.expires_at)}</strong></div></div>
          {request.justification && <div className="mt-5"><h3 className="m-0 text-sm font-bold">Request justification</h3><p className="mb-0 mt-1 whitespace-pre-wrap text-sm text-muted">{request.justification}</p></div>}
          {request.items?.length ? <div className="mt-5"><h3 className="m-0 text-sm font-bold">Requested items</h3><div className="mt-2 overflow-x-auto"><table className="w-full min-w-[480px] text-left text-sm"><thead><tr className="border-b border-line text-xs text-muted"><th className="px-2 py-2">Item</th><th className="px-2 py-2">Quantity</th><th className="px-2 py-2">Unit price</th></tr></thead><tbody>{request.items.map((item, index) => <tr key={`${item.item_name || item.custom_name || index}-${index}`} className="border-b border-line last:border-0"><td className="px-2 py-2">{item.item_name || item.custom_name || item.catalogue_item_name || 'Item'}{item.notes && <span className="block text-xs text-muted">{item.notes}</span>}</td><td className="px-2 py-2">{item.quantity} {item.unit || ''}</td><td className="px-2 py-2">{item.unit_price == null ? '—' : item.unit_price}</td></tr>)}</tbody></table></div></div> : null}
          {request.estimated_total != null && <p className="mb-0 mt-5 border-t border-line pt-4 text-right text-sm font-bold">Estimated total: UGX {Number(request.estimated_total).toLocaleString('en-UG')}</p>}
        </section>
        {submitted ? <section role="status" className="rounded-xl border border-emerald-300 bg-emerald-50 p-5 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200"><h2 className="m-0 text-base font-bold">Decision submitted</h2><p className="mb-0 mt-1 text-sm">Your {submitted} decision has been recorded. You can close this page.</p></section> : unavailable ? <section className="rounded-xl border border-line bg-panel p-5"><h2 className="m-0 text-base font-bold">This link is {expired ? 'expired' : 'already used'}</h2><p className="mb-0 mt-1 text-sm text-muted">Contact the Procurement Officer if you need a new approval link.</p></section> : <section className="rounded-xl border border-line bg-panel p-5 sm:p-7"><h2 className="m-0 text-lg font-bold">Your decision</h2><p className="mb-0 mt-1 text-sm text-muted">Review the requisition above before submitting your decision.</p><label htmlFor="external-decision-reason" className="mt-4 block text-sm font-semibold">Decision note {reason ? '(provided)' : '(optional for approval; required for rejection)'}</label><textarea id="external-decision-reason" rows={4} value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Explain your decision. A reason is required when rejecting." className="mt-1.5 block w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-sm text-content outline-none focus:border-accent" /><div className="mt-4 flex flex-wrap justify-end gap-3"><button type="button" onClick={() => void decide('rejected')} disabled={saving || !reason.trim()} className="rounded-lg border border-rose-300 px-4 py-2.5 text-sm font-bold text-rose-700 hover:bg-rose-50 disabled:opacity-50 dark:border-rose-900 dark:text-rose-300 dark:hover:bg-rose-950/30">{saving ? 'Submitting…' : 'Reject requisition'}</button><button type="button" onClick={() => void decide('approved')} disabled={saving} className="rounded-lg bg-accent px-4 py-2.5 text-sm font-bold text-white hover:opacity-90 disabled:opacity-50">{saving ? 'Submitting…' : 'Approve requisition'}</button></div>{error && <p role="alert" className="mb-0 mt-3 text-sm text-rose-700 dark:text-rose-300">{error}</p>}</section>}
      </> : <section className="rounded-xl border border-line bg-panel p-5">This approval link did not return a requisition to review.</section>}
      <p className="m-0 text-center text-xs text-muted">This page is for the named recipient. Don’t forward or share the approval link.</p>
    </div>
  </main>;
}
