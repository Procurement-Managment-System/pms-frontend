import { useState } from 'react';
import type { RequisitionRecord } from '../../api/requisitions/requisitions.ts';

interface ApprovalConfirmationProps {
  busy: boolean;
  error?: string;
  record?: RequisitionRecord;
  onConfirm: (comment: string) => void;
  onCancel: () => void;
}

const money = new Intl.NumberFormat('en-UG', {
  style: 'currency',
  currency: 'UGX',
  currencyDisplay: 'code',
  maximumFractionDigits: 0,
});

export function ApprovalConfirmation({ busy, error, record, onConfirm, onCancel }: ApprovalConfirmationProps) {
  const [comment, setComment] = useState('');
  const requestTotal = record?.estimated_total ?? record?.items.reduce(
    (total, item) => total + Number(item.unit_price || 0) * item.quantity,
    0,
  );
  const dateLabel = (value?: string | null) => value
    ? new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
    : '—';

  return (
    <div className="fixed inset-0 z-[120] grid place-items-center bg-slate-950/60 p-4">
      <section
        aria-labelledby="approval-confirmation-title"
        aria-modal="true"
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-xl border border-line bg-panel p-5 text-content shadow-2xl"
        role="alertdialog"
      >
        <header className="flex items-start justify-between gap-3">
          <div>
            <h3 className="m-0 text-lg font-semibold" id="approval-confirmation-title">Approve requisition</h3>
            <p className="mb-0 mt-1 text-xs text-muted">Confirm approval. This advances it to the next configured workflow step.</p>
          </div>
          <button type="button" aria-label="Close approval confirmation" disabled={busy} onClick={onCancel} className="rounded-md p-1 text-muted hover:bg-surface disabled:opacity-50"><span aria-hidden="true">×</span></button>
        </header>
        {record && <>
          <section className="mt-4 rounded-lg border border-line p-3" aria-label="Requisition summary">
            <div className="flex items-start justify-between gap-3">
              <div><p className="m-0 text-sm font-semibold">{record.title || 'Purchase request'}</p><p className="mb-0 mt-1 text-xs text-muted">REQ-{String(record.id).padStart(4, '0')} · {record.department_name || 'Department not listed'}</p></div>
              <span className="rounded-full bg-amber-100 px-2 py-1 text-[10px] font-semibold text-amber-900">Pending</span>
            </div>
            <dl className="mb-0 mt-3 grid grid-cols-2 gap-3 border-t border-line pt-3 text-xs">
              <div><dt className="text-muted">Requested by</dt><dd className="mb-0 mt-0.5 font-semibold">{record.requester_name || '—'}</dd></div>
              <div><dt className="text-muted">Estimated amount</dt><dd className="mb-0 mt-0.5 font-semibold">{requestTotal == null ? '—' : money.format(Number(requestTotal))}</dd></div>
              <div><dt className="text-muted">Date submitted</dt><dd className="mb-0 mt-0.5 font-semibold">{dateLabel(record.submitted_at || record.created_at)}</dd></div>
              <div><dt className="text-muted">Needed by</dt><dd className="mb-0 mt-0.5 font-semibold">{dateLabel(record.required_date)}</dd></div>
            </dl>
          </section>
          <section className="mt-3 rounded-lg bg-emerald-50 p-3 text-xs text-emerald-800" aria-label="Budget status">
            {record.department_budget?.available != null
              ? `Budget available. ${money.format(Number(record.department_budget.available_after_request ?? record.department_budget.available))} would remain after this approval.`
              : 'Budget status is available in the request details.'}
          </section>
        </>}
        <p className="mb-0 mt-3 text-xs text-muted">
          Approving releases this requisition to the next configured workflow step. The decision is recorded in the approval history.
        </p>
        {record && <label className="mt-3 block text-xs font-medium" htmlFor="approval-confirmation-comment">
          Comment (optional)
          <textarea id="approval-confirmation-comment" rows={3} maxLength={500} value={comment} disabled={busy} onChange={(event) => setComment(event.target.value)} placeholder="Add a note for the requester and procurement, such as conditions" className="mt-1.5 block w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm font-normal text-content outline-none focus:border-accent disabled:opacity-60" />
        </label>}
        {error && <p className="mt-3 text-sm text-rose-600 dark:text-rose-300" role="alert">{error}</p>}
        <div className="mt-5 flex justify-end gap-2">
          <button
            className="rounded-lg border border-line px-4 py-2 text-sm font-semibold disabled:opacity-50"
            disabled={busy}
            onClick={onCancel}
            type="button"
          >
            Cancel
          </button>
          <button
            className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
            disabled={busy}
            onClick={() => onConfirm(comment.trim())}
            type="button"
          >
            {busy ? 'Approving…' : 'Confirm Approval'}
          </button>
        </div>
      </section>
    </div>
  );
}
