import { useState } from 'react';
import { createPortal } from 'react-dom';
import { LuArrowLeft, LuTriangleAlert, LuX } from 'react-icons/lu';
import type { RequisitionRecord } from '../../api/requisitions/requisitions.ts';
import { Textarea } from '../../design-system/ui/index.ts';
import { requestCode } from '../../utils/recordCodes.ts';
import { RequisitionDialogSummary } from './ApprovalConfirmation.tsx';

/** Shortest reason accepted, the same rule as returning a request for changes. */
export const DECLINE_REASON_MIN_LENGTH = 10;
const DECLINE_REASON_MAX_LENGTH = 1000;

interface DeclineRequisitionDialogProps {
  busy: boolean;
  error?: string;
  record: RequisitionRecord;
  /** Render into document.body, like ApprovalConfirmation, so it sits above framed pages. */
  portal?: boolean;
  dark?: boolean;
  /** Called with the trimmed reason once the reviewer has confirmed the decline. */
  onConfirm: (reason: string) => void;
  onCancel: () => void;
}

/**
 * Declining takes two steps in one dialog: write the reason the requester will see, then confirm.
 * The reason is kept when going back, and when saving fails (the error shows on the confirm step).
 */
export function DeclineRequisitionDialog({ busy, error, record, portal = false, dark = false, onConfirm, onCancel }: DeclineRequisitionDialogProps) {
  const [reason, setReason] = useState('');
  const [step, setStep] = useState<'reason' | 'confirm'>('reason');
  const trimmed = reason.trim();
  const tooShort = trimmed.length < DECLINE_REASON_MIN_LENGTH;
  const code = requestCode(record.id);
  const requester = record.requester_name || 'The requester';

  const secondary =
    'inline-flex min-w-24 items-center justify-center gap-2 rounded-lg border border-line bg-panel px-5 py-2.5 text-sm font-semibold text-content hover:bg-surface disabled:opacity-50';
  const danger =
    'inline-flex min-w-30 items-center justify-center gap-2 rounded-lg bg-danger px-5 py-2.5 text-sm font-semibold text-white hover:bg-danger-hover disabled:cursor-not-allowed disabled:opacity-50';

  const dialog = (
    <div className={`fixed inset-0 z-120 grid place-items-center bg-slate-950/55 p-4${portal ? ` department-head-approval-confirmation ${dark ? 'theme-dark dark' : 'theme-light'}` : ''}`}>
      <section
        aria-labelledby="decline-requisition-title"
        aria-describedby="decline-requisition-description"
        aria-modal="true"
        className="max-h-(--modal-max-height) w-full max-w-150 overflow-y-auto rounded-2xl border border-line bg-panel p-5 text-content shadow-2xl sm:p-6"
        role="alertdialog"
      >
        <header className="flex items-start justify-between gap-3">
          <div>
            <h3 className="m-0 text-xl font-bold" id="decline-requisition-title">
              {step === 'reason' ? 'Decline Requisition' : `Decline ${code}?`}
            </h3>
            <p className="mb-0 mt-1 text-sm text-muted" id="decline-requisition-description">
              {step === 'reason'
                ? 'Explain why this requisition cannot go ahead. The requester will see this reason.'
                : `This can't be undone. ${requester} will be notified and will see your reason.`}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close decline dialog"
            disabled={busy}
            onClick={onCancel}
            className="rounded-md p-1 text-muted hover:bg-surface disabled:opacity-50"
          >
            <LuX size={16} aria-hidden="true" />
          </button>
        </header>

        <RequisitionDialogSummary record={record} />

        {step === 'reason' ? (
          <div className="mt-5">
            <label className="block text-sm font-semibold" htmlFor="decline-requisition-reason">Reason for declining</label>
            <Textarea
              id="decline-requisition-reason"
              aria-describedby="decline-requisition-reason-help"
              autoFocus
              rows={4}
              maxLength={DECLINE_REASON_MAX_LENGTH}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="For example: the budget for this period is fully committed."
              className="mt-2 min-h-24 w-full resize-y"
            />
            <p id="decline-requisition-reason-help" className="mb-0 mt-1.5 flex justify-between gap-3 text-xs text-muted">
              <span>{tooShort ? `At least ${DECLINE_REASON_MIN_LENGTH} characters.` : 'Looks good.'}</span>
              <span>{reason.length} / {DECLINE_REASON_MAX_LENGTH}</span>
            </p>
          </div>
        ) : (
          <section className="mt-5 rounded-xl border border-danger-border bg-danger-bg p-4" aria-label="Reason for declining">
            <p className="m-0 flex items-center gap-2 text-sm font-semibold text-danger-text">
              <LuTriangleAlert size={16} aria-hidden="true" />Reason the requester will see
            </p>
            <p className="mb-0 mt-2 whitespace-pre-wrap break-words text-sm text-content">{trimmed}</p>
          </section>
        )}

        {error && step === 'confirm' && (
          <p className="mt-3 text-sm text-rose-600 dark:text-rose-300" role="alert">{error}</p>
        )}

        <div className="mt-6 flex flex-wrap justify-end gap-3">
          {step === 'reason' ? (
            <>
              <button className={secondary} disabled={busy} onClick={onCancel} type="button">Cancel</button>
              <button className={danger} disabled={tooShort} onClick={() => setStep('confirm')} type="button">
                Continue
              </button>
            </>
          ) : (
            <>
              <button className={secondary} disabled={busy} onClick={() => setStep('reason')} type="button">
                <LuArrowLeft size={15} aria-hidden="true" />Back
              </button>
              <button className={danger} disabled={busy || tooShort} onClick={() => onConfirm(trimmed)} type="button">
                <LuX size={16} aria-hidden="true" />{busy ? 'Declining…' : 'Decline requisition'}
              </button>
            </>
          )}
        </div>
      </section>
    </div>
  );
  return portal ? createPortal(dialog, document.body) : dialog;
}
