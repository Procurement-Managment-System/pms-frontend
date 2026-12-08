import { useState } from 'react';
import { DashboardPanel } from '../components/dashboard/index.ts';
import { Badge } from '../design-system/ui/Badge/index.ts';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import { ExceptionAuthorizationNotice } from '../components/Requests/ExceptionAuthorizationNotice.tsx';
import type { RequisitionRecord } from '../api/requisitions/requisitions.ts';
import { formatDate, formatMoney } from '../lib/format/index.ts';
import { SearchableSelect } from '../design-system/ui/index.ts';

type Decision = 'approve' | 'return' | 'reject';
export function BudgetHolderApproveRequestPage({ onViewBudget, onBack, onContinue, record, error, onRequestException }: {
  onViewBudget: () => void;
  onBack: () => void;
  onContinue: (decision: Decision, reason: string) => Promise<boolean>;
  record: RequisitionRecord;
  error: string;
  onRequestException?: (reason: string) => Promise<void>;
}) {
  const [decision, setDecision] = useState<Decision | ''>('');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const budget = record.department_budget;
  const waiting = Boolean(record.budget_exception_requested_at);
  const outOfBudget = Boolean(budget?.requires_exception || budget?.exceeds_available);
  const status = waiting ? 'Awaiting exception review' : outOfBudget ? 'Out of budget' : budget?.has_budget ? 'Within budget' : 'No budget';

  const save = async (exception = false) => {
    if (!exception && !decision) { setFormError('Choose a decision.'); return; }
    if ((exception || decision !== 'approve') && reason.trim().length < 10) { setFormError('Enter a reason (at least 10 characters).'); return; }
    setSubmitting(true); setFormError('');
    try {
      if (exception) await onRequestException?.(reason.trim());
      else if (decision) await onContinue(decision, reason.trim());
    } finally { setSubmitting(false); }
  };

  return <DashboardPageLayout eyebrow="Budget Holder / Requests" title="Review request" description={record.title} className="budget-approve-request-page">
    <ExceptionAuthorizationNotice {...record} />
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
      {([['Allocated', budget?.allocated], ['Reserved', budget?.committed], ['Spent', budget?.spent], ['Available', budget?.available]] as const).map(([label, amount]) =>
        <DashboardPanel key={label} title={label}><strong>{formatMoney(amount)}</strong></DashboardPanel>)}
    </div>
    <div className="return-correction-main-grid">
      <DashboardPanel title="Request" className="return-correction-form-card">
        <dl className="return-correction-workflow-details">
          <div><dt>Reference</dt><dd>REQ-{String(record.id).padStart(4, '0')}</dd></div>
          <div><dt>Requester</dt><dd>{record.requester_name || '—'}</dd></div>
          {(record.physical_campus_name || record.campus || record.section_name || record.shop_name) &&
            <div><dt>Request origin</dt><dd>{[record.physical_campus_name, record.campus, record.section_name, record.shop_name].filter(Boolean).join(' / ')}</dd></div>}
          <div><dt>Department</dt><dd>{record.department_name || '—'}</dd></div>
          <div><dt>School</dt><dd>{record.campus || '—'}</dd></div>
          <div><dt>Request amount</dt><dd>{record.estimated_total == null ? 'Price pending' : formatMoney(record.estimated_total)}</dd></div>
        </dl>
        <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr><th>Item</th><th>Quantity</th><th>Unit price</th></tr></thead><tbody>
          {record.items.map((item) => <tr key={item.id}><td>{item.item_name || item.catalogue_item_name || item.custom_name}</td><td>{item.quantity} {item.unit}</td><td>{formatMoney(item.unit_price)}</td></tr>)}
        </tbody></table></div>
      </DashboardPanel>
      <DashboardPanel title="Budget review" className="return-correction-workflow-card" action={<Badge tone={outOfBudget ? 'danger' : waiting ? 'warning' : 'neutral'}>{status}</Badge>}>
        <dl className="return-correction-workflow-details">
          <div><dt>Financial year</dt><dd>{budget?.financial_year?.name || '—'}</dd></div>
          <div><dt>Current stage</dt><dd>{record.current_level_name || record.status_display}</dd></div>
          <div><dt>After this request</dt><dd>{formatMoney(budget?.available_after_request)}</dd></div>
          <div><dt>Updated</dt><dd>{record.updated_at ? formatDate(record.updated_at) : '—'}</dd></div>
        </dl>
        {budget?.item_budget_issue && <p role="status">{budget.item_budget_issue}</p>}
        <button type="button" onClick={onViewBudget}>View budget</button>
        <div className="return-correction-form-fields mt-4">
          <label className="return-correction-field">Decision<SearchableSelect value={decision} onChange={(event) => setDecision(event.target.value as Decision)}>
            <option value="">Choose decision</option><option value="approve" disabled={outOfBudget || waiting || record.can_approve === false}>Approve</option><option value="return">Return</option><option value="reject">Reject</option>
          </SearchableSelect></label>
          <label className="return-correction-field">Reason<textarea value={reason} onChange={(event) => setReason(event.target.value)} maxLength={2000} rows={3} /></label>
        </div>
      </DashboardPanel>
    </div>
    {(formError || error) && <p className="text-danger-text" role="alert">{formError || error}</p>}
    <footer className="return-correction-actions" aria-label="Review actions">
      <button type="button" className="return-correction-save-button" onClick={onBack}>Back to queue</button>
      {onRequestException && outOfBudget && <button type="button" disabled={submitting || waiting} onClick={() => void save(true)}>{waiting ? 'Awaiting exception review' : 'Request exception review'}</button>}
      <button type="button" className="return-correction-continue-button" disabled={submitting || !decision || (decision === 'approve' && (outOfBudget || waiting))} onClick={() => void save()}>{submitting ? 'Saving…' : 'Save decision'}</button>
    </footer>
  </DashboardPageLayout>;
}
