import type { RequisitionRecord } from '../../api/requisitions/requisitions.ts';
import { LuPencil } from 'react-icons/lu';
import { Button, Card, DashboardFrame } from '../../design-system/index.ts';
import type { StatusDisplay } from '../../lib/status/index.ts';
import { formatMoney } from '../../lib/format/index.ts';
import type { WorkflowStage } from '../../types/requests.ts';
import { AttachmentPreviewList, type PreviewFile } from './AttachmentPreview.tsx';
import ProgressTracker from './ProgressTracker.tsx';
import { RequisitionItemsCard, RequisitionSummaryCard } from './RequisitionDetailCards.tsx';
import './requesterRequisitionDetails.css';

interface Props {
  request: RequisitionRecord;
  status: StatusDisplay;
  total: number | null;
  stages: WorkflowStage[];
  currentLabel: string;
  tone: 'good' | 'warn' | 'bad' | 'neutral';
  reason?: string;
  returned: boolean;
  rejected: boolean;
  previews: PreviewFile[];
  onDownload: (index: number) => void;
  onBack: () => void;
  backLabel?: string;
  onEdit: (id: number) => void;
  onNewRequest?: () => void;
}

/** Read-only requester view. Reviewers keep their own decision controls and budget panels. */
export function RequesterRequisitionDetails({
  request,
  status,
  total,
  stages,
  currentLabel,
  tone,
  reason,
  returned,
  rejected,
  previews,
  onDownload,
  onBack,
  backLabel = 'My requests',
  onEdit,
  onNewRequest,
}: Props) {
  const editableDraft = request.status === 'DRAFT' && !returned && !rejected && request.can_edit;
  return (
    <DashboardFrame
      title={`Requisition – REQ-${String(request.id).padStart(4, '0')}`}
      back={{ label: backLabel, onClick: onBack }}
      actions={
        editableDraft ? (
          <Button iconStart={<LuPencil aria-hidden="true" />} onClick={() => onEdit(request.id)}>
            Edit request
          </Button>
        ) : null
      }
      className="requester-requisition-details"
    >
      <RequisitionSummaryCard request={request} status={status} total={total} />
      <ProgressTracker
        title="Approval progress"
        stages={stages}
        currentLabel={currentLabel}
        tone={tone}
      />
      {(returned || rejected) && (
        <Card
          as="section"
          padding="sm"
          className="requester-requisition-notice"
          aria-label={returned ? 'Changes needed' : 'Request rejected'}
        >
          <h2>{returned ? 'Changes needed' : 'Request rejected'}</h2>
          <p>
            {reason ||
              (returned
                ? 'Review the request and make the required changes before resubmitting.'
                : 'This requisition has been rejected.')}
          </p>
          {request.can_edit && returned && (
            <Button onClick={() => onEdit(request.id)}>Make changes and resubmit</Button>
          )}
          {rejected && onNewRequest && <Button onClick={onNewRequest}>Make another request</Button>}
        </Card>
      )}
      <RequisitionItemsCard request={request} total={total} />
      <div className="requester-requisition-lower">
        <Card
          as="section"
          padding="none"
          className="finance-review-card"
          aria-label="Justification"
        >
          <h2>Justification</h2>
          <p className="requester-requisition-purpose">
            {request.justification || 'No justification provided.'}
          </p>
          {request.is_emergency && request.emergency_justification && (
            <p className="requester-requisition-purpose">
              <strong>Emergency justification:</strong> {request.emergency_justification}
            </p>
          )}
          {request.sourcing_status === 'PENDING_APPROVAL' && (
            <section className="requester-requisition-sourcing" aria-label="Procurement method">
              <h3>Procurement method</h3>
              <dl>
                <div>
                  <dt>Method</dt>
                  <dd>{request.procurement_method_display || 'Single-source procurement'}</dd>
                </div>
                <div>
                  <dt>Proposed supplier</dt>
                  <dd>{request.proposed_supplier || '—'}</dd>
                </div>
                <div>
                  <dt>Estimated amount</dt>
                  <dd>{formatMoney(request.estimated_procurement_amount)}</dd>
                </div>
                <div>
                  <dt>Reason</dt>
                  <dd>{request.single_source_reason_category || '—'}</dd>
                </div>
                <div>
                  <dt>Justification</dt>
                  <dd>{request.single_source_justification || '—'}</dd>
                </div>
                {request.single_source_evidence_url && (
                  <div>
                    <dt>Supporting evidence</dt>
                    <dd>
                      <a href={request.single_source_evidence_url} target="_blank" rel="noreferrer">
                        {request.single_source_evidence_name || 'Open supporting document'}
                      </a>
                    </dd>
                  </div>
                )}
              </dl>
            </section>
          )}
        </Card>
        <Card
          as="section"
          padding="none"
          className="finance-review-card requester-requisition-documents"
          aria-label="Supporting documents"
        >
          <h2>
            Supporting documents{' '}
            {request.attachments && (
              <span className="finance-review-count">({request.attachments.length})</span>
            )}
          </h2>
          {request.attachments === undefined ? (
            <p className="finance-review-empty">
              Supporting documents are not available on this page.
            </p>
          ) : request.attachments.length ? (
            <AttachmentPreviewList files={previews} layout="list" onDownload={onDownload} />
          ) : (
            <p className="finance-review-empty">No supporting documents attached.</p>
          )}
        </Card>
      </div>
    </DashboardFrame>
  );
}
