import type { RequisitionTracking } from '../../api/requisitions/requisitions.ts';

export function ApprovalWorkflowStages({
  tracking,
  loading,
}: {
  tracking: RequisitionTracking | null | undefined;
  loading: boolean;
}) {
  if (loading) return <div className="approval-steps" role="status">Loading workflow details…</div>;
  if (!tracking) return <div className="approval-steps">Workflow details unavailable.</div>;

  const stage = tracking.current_level_name || tracking.workflow_route_name;
  const approvers = tracking.pending_approvers ?? [];
  const reviews = tracking.reviews ?? [];

  return (
    <div className="approval-steps" aria-label="Workflow information from request tracking">
      <span className="step-current"><i>•</i>{stage || 'Current stage unavailable'}</span>
      {approvers.length > 0 && <span className="workflow-approvers">Pending approvers: {approvers.map((approver) => approver.name).join(', ')}</span>}
      {reviews.length > 0 && <span className="workflow-reviews">Latest recorded action: {reviews[reviews.length - 1]?.decision_display || reviews[reviews.length - 1]?.decision || '—'}</span>}
      {!stage && approvers.length === 0 && reviews.length === 0 && <span>Workflow details unavailable.</span>}
    </div>
  );
}
