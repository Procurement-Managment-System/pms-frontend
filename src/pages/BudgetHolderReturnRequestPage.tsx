import { useState } from 'react';
import type { RequisitionRecord } from '../api/requisitions/requisitions.ts';
import { RequestDecisionDialog } from '../components/approvals/RequestDecisionDialog.tsx';
import { formatDate, formatMoney } from '../lib/format/index.ts';
import { requestAmount } from '../utils/approvalQueue.ts';
import { requestCode } from '../utils/recordCodes.ts';
import '../styles/budget-holder/return-correction.css';

export function BudgetHolderReturnRequestPage({
  onViewBudget,
  onBack,
  onContinue,
  record,
  error,
}: {
  onViewBudget: () => void;
  onBack: () => void;
  onContinue: (decision: 'return', reason: string) => Promise<boolean>;
  record: RequisitionRecord;
  error: string;
}) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const canReturn = record.status === 'SUBMITTED' && record.can_return === true;
  const details = [
    ['Department', record.department_name || 'Unavailable'],
    ['Requester', record.requester_name || 'Unavailable'],
    ['Submitted', formatDate(record.submitted_at)],
    ['Estimated cost', formatMoney(requestAmount(record))],
  ];

  return (
    <section className="budget-holder-dashboard return-correction-page" aria-labelledby="return-correction-title">
      <header className="bh-heading-row">
        <div>
          <p className="bh-breadcrumb">Budget Holder / Return request</p>
          <h1 id="return-correction-title">Return request</h1>
          <p className="bh-description">Tell the requester what to change before they submit again.</p>
        </div>
      </header>
      <div className="return-correction-main-grid">
        <section className="min-w-0 rounded-xl border border-line bg-panel p-4">
          <h2 className="mt-0 text-sm">{requestCode(record.id)} · {record.title || 'Purchase request'}</h2>
          <dl className="grid grid-cols-2 gap-3 text-sm">
            {details.map(([label, value]) => <div className="min-w-0" key={label}>
              <dt className="text-muted">{label}</dt>
              <dd className="m-0 break-words">{value}</dd>
            </div>)}
          </dl>
        </section>
        <section className="min-w-0 rounded-xl border border-line bg-panel p-4">
          <h2 className="mt-0 text-sm">Approval stage</h2>
          <p>{record.current_level_name || 'Unavailable'}</p>
          <button className="secondary-button" type="button" onClick={onViewBudget}>View budget</button>
        </section>
      </div>
      {error && <p role="alert">{error}</p>}
      {!canReturn && <p role="status">This purchase request cannot be sent back for changes.</p>}
      <footer className="return-correction-actions flex-wrap" aria-label="Return request actions">
        <button type="button" className="return-correction-save-button" onClick={onBack}>Back to queue</button>
        {canReturn && <button type="button" className="return-correction-continue-button" onClick={() => setDialogOpen(true)}>Send back for changes</button>}
      </footer>
      {dialogOpen && canReturn && <RequestDecisionDialog
        decision="return"
        reasonOptions={{ label: 'Reason', minLength: 10, maxLength: 1000, description: 'Explain what the requester needs to correct. Use at least 10 characters.' }}
        onClose={() => setDialogOpen(false)}
        onConfirm={async (reason) => {
          if (!await onContinue('return', reason)) throw new Error('The purchase request could not be returned.');
        }}
      />}
    </section>
  );
}
