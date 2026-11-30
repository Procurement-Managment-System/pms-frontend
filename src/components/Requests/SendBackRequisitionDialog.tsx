import { useState } from 'react';
import { createPortal } from 'react-dom';
import { LuUndo2, LuX } from 'react-icons/lu';
import type { RequisitionRecord } from '../../api/requisitions/requisitions.ts';
import { Textarea } from '../../design-system/ui/index.ts';
import { RequisitionDialogSummary } from './ApprovalConfirmation.tsx';

/** Shortest comment accepted, the same rule as declining a request. */
export const SEND_BACK_COMMENT_MIN_LENGTH = 10;
const SEND_BACK_COMMENT_MAX_LENGTH = 1000;

interface SendBackRequisitionDialogProps {
  busy: boolean;
  error?: string;
  record: RequisitionRecord;
  portal?: boolean;
  dark?: boolean;
  /** Called with the trimmed comment the requester will see. */
  onConfirm: (comment: string) => void;
  onCancel: () => void;
}

/** Send a request back for changes. Same layout as ApprovalConfirmation, but the comment is required. */
export function SendBackRequisitionDialog({ busy, error, record, portal = false, dark = false, onConfirm, onCancel }: SendBackRequisitionDialogProps) {
  const [comment, setComment] = useState('');
  const trimmed = comment.trim();
  const tooShort = trimmed.length < SEND_BACK_COMMENT_MIN_LENGTH;
  const dialog = (
    <div className={`fixed inset-0 z-[120] grid place-items-center bg-slate-950/55 p-4${portal ? ` department-head-approval-confirmation ${dark ? 'theme-dark dark' : 'theme-light'}` : ''}`}>
      <section
        aria-labelledby="send-back-confirmation-title"
        aria-describedby="send-back-confirmation-description"
        aria-modal="true"
        className="approval-confirmation-dialog max-h-[90vh] w-full max-w-150 overflow-y-auto rounded-2xl border border-line bg-panel p-5 text-content shadow-2xl sm:p-6"
        role="alertdialog"
      >
        <header className="flex items-start justify-between gap-3">
          <div>
            <h3 className="m-0 text-xl font-bold" id="send-back-confirmation-title">Send Back for Changes</h3>
            <p className="mb-0 mt-1 text-sm text-muted" id="send-back-confirmation-description">Tell the requester what to change. They will see your comment.</p>
          </div>
          <button type="button" aria-label="Close send back dialog" disabled={busy} onClick={onCancel} className="rounded-md p-1 text-muted hover:bg-surface disabled:opacity-50"><LuX size={16} aria-hidden="true" /></button>
        </header>
        <RequisitionDialogSummary record={record} />
        <label className="mt-5 block text-sm font-semibold" htmlFor="send-back-confirmation-comment">
          Comments (required)
          <Textarea id="send-back-confirmation-comment" aria-describedby="send-back-confirmation-help" rows={3} maxLength={SEND_BACK_COMMENT_MAX_LENGTH} required value={comment} disabled={busy} onChange={(event) => setComment(event.target.value)} placeholder="Explain what needs to change (e.g., attach a quotation, correct the quantity, etc.)" className="mt-2 min-h-21 w-full resize-none font-normal" />
        </label>
        <p id="send-back-confirmation-help" className="mb-0 mt-1.5 flex justify-between gap-3 text-xs text-muted">
          <span>{tooShort ? `At least ${SEND_BACK_COMMENT_MIN_LENGTH} characters.` : 'Looks good.'}</span>
          <span>{comment.length} / {SEND_BACK_COMMENT_MAX_LENGTH}</span>
        </p>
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
            className="inline-flex min-w-30 items-center justify-center gap-2 rounded-lg bg-success-strong px-5 py-2.5 text-sm font-semibold text-white hover:bg-success-strong-hover disabled:cursor-not-allowed disabled:opacity-50"
            disabled={busy || tooShort}
            onClick={() => onConfirm(trimmed)}
            type="button"
          >
            <LuUndo2 size={16} aria-hidden="true" />{busy ? 'Sending back…' : 'Send back for changes'}
          </button>
        </div>
      </section>
    </div>
  );
  return portal ? createPortal(dialog, document.body) : dialog;
}
