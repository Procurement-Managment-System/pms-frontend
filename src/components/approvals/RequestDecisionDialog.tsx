import { useId, useRef, useState } from 'react';
import { ApiError } from '../../api/client.ts';
import { Dialog, Textarea } from '../../design-system/ui/index.ts';

export type RequestDecision = 'approve' | 'reject' | 'return';

const labels = {
  approve: 'Approve request',
  reject: 'Reject request',
  return: 'Send back for changes',
  exception: 'Request exception review',
};

export function RequestDecisionDialog({ decision, onClose, onConfirm, title, confirmationText, reasonOptions, className }: {
  decision: RequestDecision | 'exception';
  title?: string;
  confirmationText?: string;
  className?: string;
  reasonOptions?: { label: string; minLength: number; maxLength: number; description: string; actionLabel?: string };
  onClose: () => void;
  onConfirm: (reason: string) => Promise<void>;
}) {
  const reasonId = useId();
  const submitting = useRef(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [fieldError, setFieldError] = useState('');
  const needsReason = decision !== 'approve';
  const reasonValid = !needsReason || reason.trim().length >= (reasonOptions?.minLength ?? 1);
  const actionLabel = reasonOptions?.actionLabel ?? title ?? labels[decision];

  async function confirm() {
    if (submitting.current || !reasonValid) return;
    submitting.current = true;
    setBusy(true);
    setError('');
    setFieldError('');
    try {
      await onConfirm(reason.trim());
      onClose();
    } catch (cause) {
      const messages = cause instanceof ApiError ? cause.fieldErrors.reason : undefined;
      if (needsReason && messages?.length) setFieldError(messages.join(' '));
      else setError(cause instanceof Error ? cause.message : 'Could not save this decision. Try again.');
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  return (
    <Dialog open size="sm" className={className} title={title ?? labels[decision]}
      description={needsReason ? reasonOptions?.description ?? 'Explain your decision before sending it.' : confirmationText ?? 'Confirm that you want to approve this purchase request.'}
      onClose={() => { if (!submitting.current) onClose(); }}
      footer={<>
        <button type="button" className="secondary-button" disabled={busy} onClick={onClose}>Cancel</button>
        <button type="button" className="primary-button" disabled={busy || !reasonValid} onClick={() => void confirm()}>
          {busy ? 'Saving…' : actionLabel}
        </button>
      </>}
    >
      {needsReason && <div className="grid gap-2">
        <label htmlFor={reasonId}>{reasonOptions?.label ?? 'Reason'}</label>
        <Textarea id={reasonId} rows={4} required disabled={busy} maxLength={reasonOptions?.maxLength} value={reason}
          aria-invalid={Boolean(fieldError)} aria-describedby={fieldError ? reasonId + '-error' : undefined}
          onChange={(event) => { setReason(event.target.value); setFieldError(''); }} />
        {fieldError && <p id={reasonId + '-error'} role="alert" className="text-sm text-rose-700">{fieldError}</p>}
      </div>}
      {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
    </Dialog>
  );
}
