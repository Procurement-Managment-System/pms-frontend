import { useState } from 'react';
import { LuSearch } from 'react-icons/lu';
import { Card } from '../components/ui/Card.tsx';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import type { RequisitionRecord } from '../api/requisitions/requisitions.ts';

const pendingStatus = {
  pending: 3,
  inProgress: 2,
  complete: 5,
  completion: 61,
};
const periodBars = [14, 21, 17, 28, 23, 25] as const;
const workflowProgress = 60;
const requestMoney = new Intl.NumberFormat('en-UG', { style: 'currency', currency: 'UGX', currencyDisplay: 'code', maximumFractionDigits: 0 });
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

function RecordApprovalCard({
  decision,
  onDecisionChange,
  reason,
  onReasonChange,
  record,
}: {
  decision: string;
  onDecisionChange: (value: string) => void;
  reason: string;
  onReasonChange: (value: string) => void;
  record: RequisitionRecord;
}) {
  const [attachments, setAttachments] = useState<string[]>([]);

  return (
    <Card
      title="Record approval"
      titleId="approve-request-record-title"
      className="return-correction-form-card"
    >
      <div>
        <p className="mb-0 text-[10px] text-muted">
          Approve and route the request to the next authorized approver.
        </p>
        <div className="return-correction-form-fields mt-4">
          <label className="return-correction-field" htmlFor="approval-request-reference">
            <span>Request reference</span>
            <input id="approval-request-reference" value={`REQ-${String(record.id).padStart(4, '0')}`} readOnly />
          </label>
          <label className="return-correction-field" htmlFor="approval-requester-department">
            <span>Requester / department</span>
            <input
              id="approval-requester-department"
              value={`${record.requester_name || 'Requester'} • ${record.department_name || 'Department not set'}`}
              readOnly
            />
          </label>
          <label className="return-correction-field" htmlFor="approval-request-amount">
            <span>Request amount</span>
            <input id="approval-request-amount" value={record.estimated_total == null ? 'Price pending' : requestMoney.format(Number(record.estimated_total))} readOnly />
          </label>
          <label className="return-correction-field" htmlFor="approval-budget-status">
            <span>Budget status</span>
            <select id="approval-budget-status" defaultValue="available">
              <option value="available">Approved budget • available</option>
              <option value="unavailable">Approved budget • unavailable</option>
            </select>
          </label>
          <label className="return-correction-field" htmlFor="approval-decision">
            <span>Decision</span>
            <select
              id="approval-decision"
              value={decision}
              onChange={(event) => onDecisionChange(event.target.value)}
            >
              <option value="" disabled>Approve • Return • Reject</option>
              <option value="approve">Approve</option>
              <option value="return">Return</option>
              <option value="reject">Reject</option>
            </select>
          </label>
          <label className="return-correction-field" htmlFor="approval-reason">
            <span>Mandatory comment / reason</span>
            <input
              id="approval-reason"
              value={reason}
              onChange={(event) => onReasonChange(event.target.value)}
              placeholder="Enter decision note"
              required
            />
          </label>
        </div>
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

function WorkflowRelatedItemsCard({ onViewBudget, record }: { onViewBudget: () => void; record: RequisitionRecord }) {
  return (
    <Card
      title="Workflow & related items"
      titleId="approve-request-workflow-title"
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
          <dd>Approve request</dd>
        </div>
        <div>
          <dt>Reference</dt>
          <dd>{`REQ-${String(record.id).padStart(4, '0')}`} • {record.department_budget?.financial_year?.name || 'Current financial year'}</dd>
        </div>
        <div>
          <dt>Budget status</dt>
          <dd>
            <button type="button" onClick={onViewBudget}>See approved budget record</button>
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
      <section className="return-correction-audit-trail" aria-labelledby="approve-request-audit-title">
        <h3 id="approve-request-audit-title">Audit trail</h3>
        <ul>
          <li>Request submitted by J. Okello</li>
          <li>Budget check passed automatically</li>
        </ul>
      </section>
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
      titleId="approve-request-related-records-title"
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

export function BudgetHolderApproveRequestPage({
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
  const { pending, inProgress, complete, completion } = pendingStatus;
  const [decision, setDecision] = useState<'approve' | 'return' | 'reject' | ''>('');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  async function continueDecision() {
    if (!decision) {
      setFormError('Choose a decision before continuing.');
      return;
    }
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
    <DashboardPageLayout
      eyebrow="Budget Holder / Approve request"
      title="Approve request"
      description="Approve and route the request to the next authorized approver."
      className="budget-approve-request-page"
      controls={
        <label className="flex h-9 w-full items-center gap-2 rounded-md border border-line bg-panel px-3 text-muted sm:w-56">
          <LuSearch size={13} aria-hidden="true" />
          <span className="sr-only">Search anything</span>
          <input
            className="min-w-0 flex-1 border-0 bg-transparent text-xs text-content outline-none"
            placeholder="Search anything"
          />
        </label>
      }
    >
      <div className="grid grid-cols-1 gap-3 xl:grid-cols-3">
        <section className="budget-approval-summary-card rounded-xl border border-line bg-panel px-4 py-3">
          <h2 className="mb-2 text-[10px] font-semibold">Pending status</h2>
          <div className="flex items-center gap-3">
            <div
              className="grid size-12 shrink-0 place-items-center rounded-full"
              style={{
                background: 'conic-gradient(#9a72dd 0 30%, #eb8e6b 30% 50%, #b8becb 50% 100%)',
              }}
              role="img"
              aria-label={`${completion}% complete`}
            >
              <span className="grid size-10 place-items-center rounded-full bg-panel text-[10px] font-bold">
                {completion}%
              </span>
            </div>
            <ul className="m-0 grid w-full list-none gap-1 p-0 text-[9px] text-muted">
              <li className="flex items-center justify-between gap-3">
                <span><i className="mr-1.5 inline-block size-1.5 rounded-full bg-violet-400" />Pending</span>
                <strong className="text-content">{pending}</strong>
              </li>
              <li className="flex items-center justify-between gap-3">
                <span><i className="mr-1.5 inline-block size-1.5 rounded-full bg-orange-400" />In progress</span>
                <strong className="text-content">{inProgress}</strong>
              </li>
              <li className="flex items-center justify-between gap-3">
                <span><i className="mr-1.5 inline-block size-1.5 rounded-full bg-slate-400" />Complete</span>
                <strong className="text-content">{complete}</strong>
              </li>
            </ul>
          </div>
        </section>
        <section className="budget-approval-summary-card rounded-xl border border-line bg-panel px-4 py-3">
          <h2 className="mb-2 text-[10px] font-semibold">Current period</h2>
          <div className="flex min-h-10 items-end justify-between gap-2">
            <div className="flex min-w-0 flex-col items-start gap-[3px]">
              <strong className="text-[17px] font-bold leading-none">FY 2026</strong>
              <span className="text-[9px] leading-tight text-muted">View workflow details</span>
            </div>
            <div className="flex h-[30px] shrink-0 items-end gap-[6px]" aria-hidden="true">
              {periodBars.map((height, index) => (
                <span
                  key={index}
                  className={`w-[11px] rounded-[3px] ${index === periodBars.length - 1 ? 'bg-[#4a84af]' : 'bg-[#d7e4f1]'}`}
                  style={{ height }}
                />
              ))}
            </div>
          </div>
        </section>
        <section className="budget-approval-summary-card rounded-xl border border-line bg-panel px-4 py-3">
          <h2 className="mb-2 text-[10px] font-semibold">Workflow progress</h2>
          <div className="return-correction-workflow-content">
            <span className="return-correction-workflow-step">Budget availability · current step</span>
            <svg
              className="return-correction-workflow-gauge"
              viewBox="0 0 100 56"
              role="img"
              aria-label={`Workflow ${workflowProgress}% complete`}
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
              <text className="return-correction-workflow-value" x="50" y="43">{workflowProgress}%</text>
              <text className="return-correction-workflow-caption" x="50" y="51">complete</text>
            </svg>
            <strong className="return-correction-workflow-state">ACTIVE</strong>
          </div>
        </section>
      </div>
      <div className="return-correction-main-grid">
        <RecordApprovalCard
          decision={decision}
          onDecisionChange={(value) => setDecision(value as typeof decision)}
          reason={reason}
          onReasonChange={setReason}
          record={record}
        />
        <WorkflowRelatedItemsCard onViewBudget={onViewBudget} record={record} />
      </div>
      <div className="grid gap-2">
        <RelatedRecordsSection requestId={record.id} />
        {(formError || error) && <p className="text-sm text-rose-700" role="alert">{formError || error}</p>}
        <footer className="return-correction-actions" aria-label="Approve request actions">
          <button type="button" className="return-correction-save-button" onClick={onBack}>Back to queue</button>
          <button type="button" className="return-correction-continue-button" disabled={submitting} onClick={() => void continueDecision()}>{submitting ? 'Saving…' : 'Continue'}</button>
        </footer>
      </div>
    </DashboardPageLayout>
  );
}
