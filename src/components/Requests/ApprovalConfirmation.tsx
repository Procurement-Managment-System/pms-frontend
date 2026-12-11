import { useState } from 'react';
import { createPortal } from 'react-dom';
import { LuBanknote, LuCalendarDays, LuCheck, LuFileText, LuUserRound, LuX } from 'react-icons/lu';
import type { RequisitionRecord } from '../../api/requisitions/requisitions.ts';
import { formatDate, formatMoney } from '../../lib/format/index.ts';
import { Textarea } from '../../design-system/ui/index.ts';
import { requestAmount } from '../../utils/approvalQueue.ts';

interface ApprovalConfirmationProps {
  busy: boolean;
  error?: string;
  record?: RequisitionRecord;
  portal?: boolean;
  dark?: boolean;
  confirmLabel?: string;
  onConfirm: (comment: string) => void;
  onCancel: () => void;
}

export function ApprovalConfirmation({ busy, error, record, portal = false, dark = false, confirmLabel = 'Approve', onConfirm, onCancel }: ApprovalConfirmationProps) {
  const heading = confirmLabel === 'Approve' ? 'Approve Requisition' : confirmLabel;
  const [comment, setComment] = useState('');
  const dialog = (
    <div className={`fixed inset-0 z-[120] grid place-items-center bg-slate-950/55 p-4${portal ? ` department-head-approval-confirmation ${dark ? 'theme-dark dark' : 'theme-light'}` : ''}`}>
      <section
        aria-labelledby="approval-confirmation-title"
        aria-modal="true"
        className="approval-confirmation-dialog max-h-[90vh] w-full max-w-150 overflow-y-auto rounded-2xl border border-line bg-panel p-5 text-content shadow-2xl sm:p-6"
        role="alertdialog"
      >
        <header className="flex items-start justify-between gap-3">
          <div>
            <h3 className="m-0 text-xl font-bold" id="approval-confirmation-title">{heading}</h3>
            <p className="mb-0 mt-1 text-sm text-muted">{confirmLabel === 'Approve' ? 'Confirm the approval of this requisition.' : 'Confirm forwarding this request to the school Approver.'}</p>
          </div>
          <button type="button" aria-label="Close approval confirmation" disabled={busy} onClick={onCancel} className="rounded-md p-1 text-muted hover:bg-surface disabled:opacity-50"><LuX size={16} aria-hidden="true" /></button>
        </header>
        {record && <RequisitionDialogSummary record={record} />}
        {record && <label className="mt-5 block text-sm font-semibold" htmlFor="approval-confirmation-comment">
          Comments (optional)
          <Textarea id="approval-confirmation-comment" rows={3} maxLength={500} value={comment} disabled={busy} onChange={(event) => setComment(event.target.value)} placeholder="Add a comment (e.g., approval note, conditions, etc.)" className="mt-2 min-h-21 w-full resize-none font-normal" />
        </label>}
        {error && <p className="mt-3 text-sm text-rose-600 dark:text-rose-300" role="alert">{error}</p>}
        <div className="mt-6 flex justify-end gap-3">
          <button
            className="min-w-24 rounded-lg border border-line bg-panel px-5 py-2.5 text-sm font-semibold text-content hover:bg-surface disabled:opacity-50"
            disabled={busy}
            onClick={onCancel}
            type="button"
          >
            Cancel
          </button>
          <button
            className="inline-flex min-w-30 items-center justify-center gap-2 rounded-lg bg-success-strong px-5 py-2.5 text-sm font-semibold text-white hover:bg-success-strong-hover disabled:opacity-50"
            disabled={busy}
            onClick={() => onConfirm(comment.trim())}
            type="button"
          >
            <LuCheck size={16} aria-hidden="true" />{busy ? (confirmLabel === 'Approve' ? 'Approving…' : 'Forwarding…') : confirmLabel}
          </button>
        </div>
      </section>
    </div>
  );
  return portal ? createPortal(dialog, document.body) : dialog;
}

/** The request summary shown at the top of the Approve and Decline dialogs. */
export function RequisitionDialogSummary({ record }: { record: RequisitionRecord }) {
  const requestTotal = requestAmount(record);
  const totalLabel = formatMoney(requestTotal, { missing: 'Budget price unavailable' });
  return (
    <section className="mt-5 rounded-xl border border-line px-4" aria-label="Requisition summary">
      <div className="flex items-center gap-4 py-4">
        <span className="grid h-12 w-12 flex-none place-items-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-900/40 dark:text-brand-200"><LuFileText size={22} aria-hidden="true" /></span>
        <div className="min-w-0 flex-1"><p className="m-0 truncate text-base font-bold text-content">{record.title || 'Purchase request'}</p><p className="mb-0 mt-1 text-xs text-muted">REQ-{String(record.id).padStart(4, '0')} <span aria-hidden="true">·</span> {record.department_name || 'Department not listed'}</p></div>
        <span className="flex-none self-start rounded-full bg-warning-bg px-3 py-1 text-xs font-semibold text-warning-text">{record.status_display || 'Pending'}</span>
      </div>
      <dl className="mb-0 grid grid-cols-1 gap-3 border-t border-line py-4 text-sm sm:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,1fr)] sm:gap-0">
        <div className="min-w-0 sm:pr-4"><dt className="text-xs text-muted">Requested by</dt><dd className="mb-0 mt-1.5 flex min-w-0 items-center gap-2 font-semibold"><LuUserRound size={16} className="flex-none text-muted" aria-hidden="true" /><span className="min-w-0 break-words">{record.requester_name || '—'}</span></dd></div>
        <div className="min-w-0 sm:border-l sm:border-line sm:px-4"><dt className="text-xs text-muted">Estimated cost</dt><dd className="mb-0 mt-1.5 flex min-w-0 items-center gap-2 font-semibold"><LuBanknote size={16} className="flex-none text-muted" aria-hidden="true" /><span className="min-w-0 break-words">{totalLabel}</span></dd></div>
        <div className="min-w-0 sm:border-l sm:border-line sm:pl-4"><dt className="text-xs text-muted">Required by</dt><dd className="mb-0 mt-1.5 flex min-w-0 items-center gap-2 font-semibold"><LuCalendarDays size={16} className="flex-none text-muted" aria-hidden="true" /><span className="min-w-0 break-words">{formatDate(record.required_date)}</span></dd></div>
      </dl>
    </section>
  );
}
