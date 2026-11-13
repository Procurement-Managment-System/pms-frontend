import { useState } from 'react';
import { LuCheck, LuDownload, LuX } from 'react-icons/lu';
import type { RequisitionRecord } from '../../api/requisitions/requisitions.ts';

const money = new Intl.NumberFormat('en-UG', {
  style: 'currency',
  currency: 'UGX',
  currencyDisplay: 'code',
  maximumFractionDigits: 0,
});

function formatMoney(value: string | number | null | undefined) {
  if (value == null || value === '') return '—';
  const amount = Number(value);
  return Number.isFinite(amount) ? money.format(amount) : '—';
}

function formatDate(value: string | null | undefined) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? '—'
    : date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function ApprovalReviewDialog({
  record,
  loading,
  canApprove,
  saving,
  error,
  onClose,
  onApprove,
  onReject,
  onRequestClarification,
}: {
  record: RequisitionRecord;
  loading: boolean;
  canApprove: boolean;
  saving: boolean;
  error?: string;
  onClose: () => void;
  onApprove: () => Promise<boolean>;
  onReject: (reason: string) => Promise<boolean>;
  onRequestClarification: (reason: string) => Promise<boolean>;
}) {
  const [reasonMode, setReasonMode] = useState<'reject' | 'clarification' | null>(null);
  const [reason, setReason] = useState('');
  const departmentReview = record.reviews?.find((review) => /department/i.test(review.level_name || ''));
  const departmentApproval = departmentReview?.decision_display || (/budget[\s-]*holder/i.test(record.current_level_name || '') ? 'Approved' : 'Pending');
  const requestValue = record.estimated_total ?? record.items.reduce((sum, item) => {
    const unitPrice = Number(item.unit_price);
    return sum + (Number.isFinite(unitPrice) ? unitPrice * item.quantity : 0);
  }, 0);
  const budget = record.department_budget;

  return (
    <div className="fixed inset-0 z-[110] grid place-items-center bg-slate-950/55 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) onClose(); }}>
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="approval-review-dialog-title"
        className="approval-review-dialog max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-line bg-panel p-4 text-content shadow-2xl sm:p-5"
      >
        <header className="flex items-start justify-between gap-3">
          <div>
            <h2 id="approval-review-dialog-title" className="m-0 flex items-center gap-2 text-lg font-bold">
              Request Details <span className="rounded-full bg-violet-100 px-2.5 py-1 text-xs font-semibold text-[#704cf3]">For Review</span>
            </h2>
            <p className="mb-0 mt-2 text-sm font-bold">REQ-{String(record.id).padStart(4, '0')}</p>
            <p className="mb-0 mt-1 text-sm text-muted">{record.title || 'Purchase request'}</p>
          </div>
          <button type="button" aria-label="Close request details" disabled={saving} onClick={onClose} className="rounded-md p-1 text-muted hover:bg-surface hover:text-content disabled:opacity-50"><LuX size={18}/></button>
        </header>

        {loading ? <p role="status" className="my-4 rounded-lg border border-line p-4 text-sm text-muted">Loading request details…</p> : <>
          <section className="mt-4 grid gap-x-4 gap-y-3 rounded-lg border border-line p-3 text-sm sm:grid-cols-2" aria-label="Request summary">
            <div className="flex justify-between gap-3"><span className="text-muted">Department</span><strong className="text-right">{record.department_name || '—'}</strong></div>
            <div className="flex justify-between gap-3"><span className="text-muted">Requested by</span><strong className="text-right">{record.requester_name || '—'}</strong></div>
            <div className="flex justify-between gap-3"><span className="text-muted">Date Submitted</span><strong className="text-right">{formatDate(record.submitted_at || record.created_at)}</strong></div>
            <div className="flex justify-between gap-3"><span className="text-muted">Dept. Approval</span><strong className="text-right">{departmentApproval}</strong></div>
            <div className="flex justify-between gap-3 sm:col-span-2"><span className="text-muted">Request Value</span><strong className="text-right">{formatMoney(requestValue)}</strong></div>
          </section>

          <section className="mt-3 rounded-lg border border-line p-3" aria-label="Budget impact">
            <div className="mb-2 flex items-center justify-between gap-3"><h3 className="m-0 text-sm font-bold">Budget Impact</h3><span className="text-xs text-accent">{budget?.financial_year?.name || ''}</span></div>
            <div className="grid grid-cols-3 gap-2 text-xs">
              <div><span className="block text-muted">Allocated</span><strong className="mt-1 block">{formatMoney(budget?.allocated)}</strong></div>
              <div><span className="block text-muted">Committed</span><strong className="mt-1 block">{formatMoney(budget?.committed)}</strong></div>
              <div><span className="block text-muted">Available</span><strong className="mt-1 block text-[#704cf3]">{formatMoney(budget?.available)}</strong></div>
            </div>
          </section>

          <section className="mt-3 rounded-lg border border-line p-3" aria-label="Supporting documents">
            <h3 className="m-0 text-sm font-bold">Supporting Documents ({record.attachments?.length ?? 0})</h3>
            {record.attachments?.length ? <ul className="mb-0 mt-2 divide-y divide-line p-0">
              {record.attachments.map((attachment) => <li key={attachment.id} className="flex items-center justify-between gap-3 py-2 text-sm first:pt-0 last:pb-0">
                <a className="min-w-0 truncate text-accent underline" href={attachment.file} target="_blank" rel="noreferrer">{attachment.original_name || 'Open document'}</a>
                <a aria-label={`Download ${attachment.original_name || 'document'}`} href={attachment.file} target="_blank" rel="noreferrer" className="shrink-0 rounded-md border border-line p-1.5 text-muted hover:border-accent hover:text-accent"><LuDownload size={14}/></a>
              </li>)}
            </ul> : <p className="mb-0 mt-2 text-sm text-muted">No supporting documents attached.</p>}
          </section>
        </>}

        {reasonMode && <label className="mt-3 grid gap-1 text-sm font-medium">{reasonMode === 'reject' ? 'Reason for rejection' : 'Clarification reason'}
          <textarea rows={3} value={reason} disabled={saving} onChange={(event) => setReason(event.target.value)} placeholder={reasonMode === 'reject' ? 'Explain why this request is being rejected' : 'Explain what the requester needs to clarify'} className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm" />
        </label>}
        {error && <p role="alert" className="mb-0 mt-3 text-sm text-rose-600">{error}</p>}

        <footer className="mt-4 flex flex-wrap justify-end gap-2 border-t border-line pt-3">
          <button type="button" disabled={loading || saving || (reasonMode === 'reject' && !reason.trim())} onClick={() => reasonMode === 'reject' ? void onReject(reason) : (setReason(''), setReasonMode('reject'))} className="rounded-lg bg-[#704cf3] px-3 py-2 text-sm font-semibold text-white hover:bg-[#603de6] disabled:cursor-not-allowed disabled:opacity-50">{reasonMode === 'reject' ? 'Confirm rejection' : 'Reject'}</button>
          <button type="button" disabled={saving} onClick={onClose} className="rounded-lg border border-[#704cf3] px-3 py-2 text-sm font-semibold text-[#704cf3] hover:bg-violet-50 disabled:opacity-50">Return</button>
          <button type="button" disabled={loading || saving || (reasonMode === 'clarification' && !reason.trim())} onClick={() => reasonMode === 'clarification' ? void onRequestClarification(reason) : (setReason(''), setReasonMode('clarification'))} className="rounded-lg border border-[#704cf3] px-3 py-2 text-sm font-semibold text-[#704cf3] hover:bg-violet-50 disabled:opacity-50">{reasonMode === 'clarification' ? 'Send clarification request' : 'Request clarification'}</button>
          <button type="button" disabled={loading || saving || !canApprove} title={!canApprove ? 'A valid department budget and complete request pricing are required before approval.' : undefined} onClick={() => void onApprove()} className="inline-flex items-center gap-1.5 rounded-lg bg-[#704cf3] px-3 py-2 text-sm font-semibold text-white hover:bg-[#603de6] disabled:cursor-not-allowed disabled:opacity-50"><LuCheck size={15}/>{saving ? 'Approving…' : 'Verify & Approve'}</button>
        </footer>
      </section>
    </div>
  );
}
