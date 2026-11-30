import { useRef, useState } from 'react';
import { ApiError } from '../../api/client.ts';
import type { RequisitionRecord } from '../../api/requisitions/requisitions.ts';
import { ApprovalConfirmation } from './ApprovalConfirmation.tsx';
import { DeclineRequisitionDialog } from './DeclineRequisitionDialog.tsx';
import { SendBackRequisitionDialog } from './SendBackRequisitionDialog.tsx';

export type PurchaseRequestDecision = 'approve' | 'reject' | 'return';

/**
 * The one set of purchase-request decision dialogs: Approve Requisition, the two-step Decline,
 * and Send Back for Changes. Same contract as RequestDecisionDialog: onConfirm saves the decision
 * and rejects on failure; the dialog shows the error and stays open, or closes once it succeeds.
 */
export function PurchaseRequestDecisionDialog({ decision, record, portal, dark, onClose, onConfirm }: {
  decision: PurchaseRequestDecision;
  /** Optional only for approval, which then shows no request summary or comment. */
  record?: RequisitionRecord;
  portal?: boolean;
  dark?: boolean;
  onClose: () => void;
  onConfirm: (text: string) => Promise<unknown>;
}) {
  const submitting = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function confirm(text: string) {
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setError('');
    let saved = false;
    try {
      await onConfirm(text);
      saved = true;
    } catch (cause) {
      const reasonErrors = cause instanceof ApiError ? cause.fieldErrors.reason : undefined;
      setError(reasonErrors?.length
        ? reasonErrors.join(' ')
        : cause instanceof Error && cause.message ? cause.message : 'Could not save this decision. Try again.');
    } finally {
      submitting.current = false;
      setBusy(false);
    }
    if (saved) onClose();
  }

  const cancel = () => { if (!submitting.current) onClose(); };

  if (decision === 'approve') {
    return <ApprovalConfirmation busy={busy} error={error} record={record} portal={portal} dark={dark} onCancel={cancel} onConfirm={(comment) => void confirm(comment)} />;
  }
  if (!record) return null;
  if (decision === 'reject') {
    return <DeclineRequisitionDialog busy={busy} error={error} record={record} portal={portal} dark={dark} onCancel={cancel} onConfirm={(reason) => void confirm(reason)} />;
  }
  return <SendBackRequisitionDialog busy={busy} error={error} record={record} portal={portal} dark={dark} onCancel={cancel} onConfirm={(comment) => void confirm(comment)} />;
}
