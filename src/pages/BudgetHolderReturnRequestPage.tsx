import { useState } from 'react';
import { Card } from '../components/ui/Card.tsx';
import type { RequisitionRecord } from '../api/requisitions/requisitions.ts';
import '../styles/budget-holder/return-correction.css';

const pendingStatuses = [
  { label: 'Pending', count: 3, tone: 'pending' },
  { label: 'In progress', count: 2, tone: 'in-progress' },
  { label: 'Complete', count: 5, tone: 'complete' },
] as const;
const periodBars = [14, 21, 17, 28, 23, 25] as const;
const workflowTicks = Array.from({ length: 11 }, (_, index) => {
  const angle = ((-160 + index * 14) * Math.PI) / 180;
  const innerRadius = 30;
  const outerRadius = 39;
  return {
    x1: 50 + innerRadius * Math.cos(angle),
    y1: 49 + innerRadius * Math.sin(angle),
    x2: 50 + outerRadius * Math.cos(angle),
    y2: 49 + outerRadius * Math.sin(angle),
    complete: index < 7,
  };
});
const requestMoney = new Intl.NumberFormat('en-UG', { style: 'currency', currency: 'UGX', maximumFractionDigits: 0 });

function PendingStatusCard() {
  return (
    <Card
      title="Pending status"
      titleId="pending-status-title"
      className="return-correction-summary-card"
    >
      <div className="return-correction-status-content">
        <div className="return-correction-status-donut" aria-hidden="true">
          <span>
            <strong>61%</strong>
            <small>complete</small>
          </span>
        </div>
        <ul className="return-correction-status-legend" aria-label="Request status counts">
          {pendingStatuses.map(({ label, count, tone }) => (
            <li key={label}>
              <span className={`return-correction-status-dot is-${tone}`} aria-hidden="true" />
              <span>{label}</span>
              <strong>{count}</strong>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}

function CurrentPeriodCard() {
  return (
    <Card
      title="Current period"
      titleId="current-period-title"
      className="return-correction-summary-card"
    >
      <div className="return-correction-period-content">
        <div>
          <strong className="return-correction-period-name">FY 2026</strong>
          <span className="return-correction-period-link">View workflow details</span>
        </div>
        <div className="return-correction-period-bars" aria-hidden="true">
          {periodBars.map((height, index) => (
            <span
              key={index}
              className={index === periodBars.length - 1 ? 'is-current' : ''}
              style={{ height }}
            />
          ))}
        </div>
      </div>
    </Card>
  );
}

function WorkflowProgressCard() {
  return (
    <Card
      title="Workflow progress"
      titleId="workflow-progress-title"
      className="return-correction-summary-card"
    >
      <div className="return-correction-workflow-content">
        <span className="return-correction-workflow-step">Budget availability · current step</span>
        <svg
          className="return-correction-workflow-gauge"
          viewBox="0 0 100 56"
          role="img"
          aria-label="Workflow 60 percent complete"
        >
          {workflowTicks.map((tick, index) => (
            <line
              key={index}
              x1={tick.x1}
              y1={tick.y1}
              x2={tick.x2}
              y2={tick.y2}
              className={tick.complete ? 'is-complete' : ''}
            />
          ))}
          <text className="return-correction-workflow-value" x="50" y="43">60%</text>
          <text className="return-correction-workflow-caption" x="50" y="51">complete</text>
        </svg>
        <strong className="return-correction-workflow-state">ACTIVE</strong>
      </div>
    </Card>
  );
}

function WorkflowRelatedItemsCard({ onViewBudget, record }: { onViewBudget: () => void; record: RequisitionRecord }) {
  return (
    <Card
      title="Workflow & related items"
      titleId="return-workflow-title"
      className="return-correction-workflow-card"
      action={<span className="return-correction-workflow-badge">IN PROGRESS</span>}
    >
      <dl className="return-correction-workflow-details">
        <div>
          <dt>Owner</dt>
          <dd>Grace N.</dd>
        </div>
        <div>
          <dt>Current step</dt>
          <dd>Return request</dd>
        </div>
        <div>
          <dt>Reference</dt>
          <dd>{`REQ-${String(record.id).padStart(4, '0')}`} • {record.department_budget?.financial_year?.name || 'Current financial year'}</dd>
        </div>
        <div>
          <dt>Budget status</dt>
          <dd>
            <button type="button" onClick={onViewBudget}>
              See approved budget record
            </button>
          </dd>
        </div>
        <div>
          <dt>Next action</dt>
          <dd>Authorized approval</dd>
        </div>
        <div>
          <dt>Last updated</dt>
          <dd>Today • sample activity</dd>
        </div>
      </dl>
      <section className="return-correction-audit-trail" aria-labelledby="return-audit-title">
        <h3 id="return-audit-title">Audit trail</h3>
        <ul>
          <li>Request submitted by J. Okello</li>
          <li>Budget check passed automatically</li>
        </ul>
      </section>
    </Card>
  );
}

function ReturnWithCommentsSection({
  decision,
  onDecisionChange,
  reason,
  onReasonChange,
  record,
}: {
  decision: 'approve' | 'return' | 'reject';
  onDecisionChange: (value: 'approve' | 'return' | 'reject') => void;
  reason: string;
  onReasonChange: (value: string) => void;
  record: RequisitionRecord;
}) {
  const [reasonTouched, setReasonTouched] = useState(false);
  const [attachments, setAttachments] = useState<string[]>([]);
  const requiresReason = decision !== 'approve';
  const reasonIsInvalid = requiresReason && reason.trim().length < 10;

  return (
    <Card
      title="Return with comments"
      titleId="return-comments-title"
      className="return-correction-form-card"
    >
      <div className="return-correction-form-fields">
        <label className="return-correction-field" htmlFor="return-request-reference">
          <span>Request reference</span>
          <input id="return-request-reference" value={`REQ-${String(record.id).padStart(4, '0')}`} readOnly />
        </label>
        <label className="return-correction-field" htmlFor="return-requester-department">
          <span>Requester / department</span>
          <input
            id="return-requester-department"
            value={`${record.requester_name || 'Requester'} • ${record.department_name || 'Department not set'}`}
            readOnly
          />
        </label>
        <label className="return-correction-field" htmlFor="return-request-amount">
          <span>Request amount</span>
          <input id="return-request-amount" value={record.estimated_total == null ? 'Price pending' : requestMoney.format(Number(record.estimated_total))} readOnly />
        </label>
        <label className="return-correction-field" htmlFor="return-budget-status">
          <span>Budget status</span>
          <select id="return-budget-status" defaultValue="available">
            <option value="available">Approved budget • available</option>
            <option value="unavailable">Approved budget • unavailable</option>
          </select>
        </label>
        <label className="return-correction-field" htmlFor="return-decision">
          <span>Decision</span>
          <select
            id="return-decision"
            value={decision}
            onChange={(event) => onDecisionChange(event.target.value as 'approve' | 'return' | 'reject')}
          >
            <option value="approve">Approve</option>
            <option value="return">Return for correction</option>
            <option value="reject">Reject</option>
          </select>
        </label>
        <label className="return-correction-field" htmlFor="return-reason">
          <span>Mandatory comment / reason</span>
          <textarea
            id="return-reason"
            rows={1}
            value={reason}
            maxLength={1000}
            required={requiresReason}
            minLength={requiresReason ? 10 : undefined}
            aria-invalid={reasonTouched && reasonIsInvalid}
            aria-describedby={reasonTouched && reasonIsInvalid ? 'return-reason-error' : undefined}
            placeholder="Enter decision note"
            onChange={(event) => onReasonChange(event.target.value)}
            onBlur={() => setReasonTouched(true)}
          />
          {reasonTouched && reasonIsInvalid && (
            <span className="return-correction-field-error" id="return-reason-error" role="alert">
              Enter a reason of at least 10 characters to return this request.
            </span>
          )}
        </label>
      </div>
      <div className="return-correction-supporting-documents">
        <span className="return-correction-supporting-title">Supporting documents</span>
        <div className="return-correction-supporting-actions">
          <label className="return-correction-attachment-trigger">
            + Add attachment
            <input
              type="file"
              multiple
              aria-label="Add supporting attachments"
              onChange={(event) =>
                setAttachments(Array.from(event.target.files ?? [], (file) => file.name))
              }
            />
          </label>
          <span>or</span>
          <input
            className="return-correction-record-link"
            type="url"
            aria-label="Link a related procurement record"
            placeholder="Link a related procurement record"
          />
        </div>
        {attachments.length > 0 && (
          <ul className="return-correction-attachment-list" aria-label="Attached documents">
            {attachments.map((file) => <li key={file}>{file}</li>)}
          </ul>
        )}
      </div>
    </Card>
  );
}

const relatedRecords = [
  { reference: 'REQ-2418', description: 'Medical supplies • Ward A', status: 'Linked' },
  { reference: 'BUD-4102', description: 'Clinical supplies budget', status: 'Available' },
  { reference: 'SUP-028', description: 'Crestline Distributors', status: 'Verified' },
  { reference: 'POL-04', description: 'Competitive quote policy', status: 'Compliant' },
] as const;

function RelatedRecordsSection({ requestId }: { requestId: number }) {
  return (
    <Card
      title="Related records"
      titleId="related-records-title"
      className="return-correction-records-card"
    >
      <ul className="return-correction-records-grid">
        {relatedRecords.map(({ reference, description, status }, index) => (
          <li key={reference}>
            <strong className="return-correction-record-reference">{index === 0 ? `REQ-${String(requestId).padStart(4, '0')}` : reference}</strong>
            <span className="return-correction-record-description">{description}</span>
            <span className={`return-correction-record-status is-${status.toLowerCase()}`}>
              {status}
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function BudgetHolderReturnRequestPage({
  onViewBudget,
  onBack,
  onContinue,
  record,
  error,
}: {
  onViewBudget: () => void;
  onBack: () => void;
  onContinue: (decision: 'approve' | 'return' | 'reject', reason: string) => Promise<boolean>;
  record: RequisitionRecord;
  error: string;
}) {
  const [decision, setDecision] = useState<'approve' | 'return' | 'reject'>('return');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  async function continueDecision() {
    if (decision !== 'approve' && reason.trim().length < 10) {
      setFormError('Enter a reason of at least 10 characters for this decision.');
      return;
    }
    setFormError('');
    setSubmitting(true);
    try {
      await onContinue(decision, reason);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="budget-holder-dashboard return-correction-page" aria-labelledby="return-correction-title">
      <header className="bh-heading-row">
        <div>
          <p className="bh-breadcrumb">Budget Holder / Return request</p>
          <h1 id="return-correction-title">Return request</h1>
          <p className="bh-description">Enter comments so the requester can revise and resubmit.</p>
        </div>
      </header>
      <div className="return-correction-summary-grid">
        <PendingStatusCard />
        <CurrentPeriodCard />
        <WorkflowProgressCard />
      </div>
      <div className="return-correction-main-grid">
        <ReturnWithCommentsSection
          decision={decision}
          onDecisionChange={setDecision}
          reason={reason}
          onReasonChange={setReason}
          record={record}
        />
        <WorkflowRelatedItemsCard onViewBudget={onViewBudget} record={record} />
      </div>
      <RelatedRecordsSection requestId={record.id} />
      {(formError || error) && <p className="text-sm text-rose-700" role="alert">{formError || error}</p>}
      <footer className="return-correction-actions" aria-label="Return request actions">
        <button type="button" className="return-correction-save-button" onClick={onBack}>Back to queue</button>
        <button type="button" className="return-correction-continue-button" disabled={submitting} onClick={() => void continueDecision()}>{submitting ? 'Saving…' : 'Continue'}</button>
      </footer>
    </section>
  );
}
