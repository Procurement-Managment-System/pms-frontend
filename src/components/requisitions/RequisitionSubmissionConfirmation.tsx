import { LuCircleCheck } from 'react-icons/lu';
import { Button, PageHeader } from '../../design-system/index.ts';
import { requestCode } from '../../utils/recordCodes.ts';

/** One confirmation for standard, catalogue-prefilled and saved-draft submissions. */
export function RequisitionSubmissionConfirmation({
  requestId,
  title,
  itemCount,
  category,
  onView,
  onCreateAnother,
  onBack,
  backLabel = 'Back to requests',
}: {
  requestId: number;
  title: string;
  itemCount: number;
  category: string;
  onView?: () => void;
  onCreateAnother: () => void;
  onBack: () => void;
  backLabel?: string;
}) {
  return (
    <>
      <PageHeader title="Requisition submitted" className="requisition-page-heading" />
      <section
        className="requisition-form-card requisition-success"
        aria-label="Submission confirmation"
      >
        <LuCircleCheck className="requisition-success-icon" size={40} aria-hidden="true" />
        <h2>{requestId ? requestCode(requestId) : 'Your requisition'}</h2>
        <p>
          Your requisition has been sent for approval. You’ll be notified when its status changes.
        </p>
        <dl className="requisition-grid requisition-review-summary">
          <div>
            <dt>Title</dt>
            <dd>{title}</dd>
          </div>
          <div>
            <dt>Status</dt>
            <dd>Pending approval</dd>
          </div>
          <div>
            <dt>Items</dt>
            <dd>{itemCount}</dd>
          </div>
          <div>
            <dt>Category</dt>
            <dd>{category}</dd>
          </div>
        </dl>
        <div className="requisition-action-buttons">
          {onView && <Button onClick={onView}>View requisition</Button>}
          <Button variant="outline" onClick={onCreateAnother}>
            Create another
          </Button>
          <Button variant="outline" onClick={onBack}>
            {backLabel}
          </Button>
        </div>
      </section>
    </>
  );
}
