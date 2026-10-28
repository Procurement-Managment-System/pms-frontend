import type {
  RequisitionRecord,
  RequisitionTracking,
  WorkflowRoute,
} from '../api/requisitions/requisitions.ts';
import type { WorkflowStage } from '../types/requests.ts';

type TrackerTone = 'good' | 'warn' | 'bad' | 'neutral';
type TrackerStatus = 'completed' | 'in_progress' | 'returned' | 'rejected' | 'pending';

const APPROVED_STATUSES = ['APPROVED', 'RECEIVED', 'DELIVERED', 'VERIFIED', 'DISPUTED'];

function formatStageDate(value?: string | null) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ''
    : new Intl.DateTimeFormat('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }).format(date);
}

export function buildTrackerStages({
  request,
  tracking,
  route,
}: {
  request: RequisitionRecord;
  tracking: RequisitionTracking | null;
  route: WorkflowRoute | null;
}): { stages: WorkflowStage[]; currentLabel: string; tone: TrackerTone } {
  const reviews = tracking?.reviews ?? [];
  const approvals = reviews.filter((review) => review.decision === 'approved');
  const lastReview = tracking?.latest_review ?? reviews.at(-1) ?? null;
  const status = request.status;
  const approvalDone = APPROVED_STATUSES.includes(status);
  const rejected = status === 'REJECTED' || (status === 'DRAFT' && lastReview?.decision === 'rejected');
  const returned = !rejected && (
    status === 'RETURNED_FOR_REVISION' || (status === 'DRAFT' && Boolean(tracking?.needs_changes))
  );
  const underReview = status === 'SUBMITTED';

  const definitions = route?.stages?.length
    ? [...route.stages]
        .sort((left, right) => left.order - right.order)
        .map((stage) => ({
          name: stage.approval_level_name || stage.name,
          role: stage.is_required ? 'approval' : '(if required)',
          levelName: stage.approval_level_name || stage.name,
        }))
    : [];

  let activeIndex = Math.min(approvals.length, definitions.length - 1);
  if (underReview && request.current_level_name) {
    const target = request.current_level_name.trim().toLowerCase();
    const matchingIndex = definitions.findIndex((definition) => {
      const level = definition.levelName.trim().toLowerCase();
      const name = definition.name.trim().toLowerCase();
      return level === target
        || name === target
        || (target.includes('budget') && (level.includes('budget') || name.includes('budget')))
        || (target.includes('department') && (level.includes('department') || name.includes('department')))
        || (target.includes('finance') && (level.includes('finance') || name.includes('finance')))
        || (target.includes('procurement') && (level.includes('procurement') || name.includes('procurement')));
    });
    if (matchingIndex >= 0) activeIndex = matchingIndex;
  }

  const rows: { name: string; role: string; date: string; status: TrackerStatus }[] = [
    {
      name: 'Requisition',
      role: 'submitted',
      date: formatStageDate(request.submitted_at || ((rejected || returned) ? request.created_at : null)),
      status: request.submitted_at || rejected || returned ? 'completed' : 'pending',
    },
  ];

  definitions.forEach((definition, index) => {
    let stageStatus: TrackerStatus = 'pending';
    let date = '';
    if (approvalDone || index < activeIndex) {
      stageStatus = 'completed';
      date = formatStageDate(approvals[index]?.created_at);
    } else if (index === activeIndex) {
      if (rejected) {
        stageStatus = 'rejected';
        date = formatStageDate(lastReview?.created_at);
      } else if (returned) {
        stageStatus = 'returned';
        date = formatStageDate(request.returned_at || request.updated_at);
      } else if (underReview) {
        stageStatus = 'in_progress';
      }
    }
    rows.push({ name: definition.name, role: definition.role, date, status: stageStatus });
  });

  const stages = rows as unknown as WorkflowStage[];
  const stopped = rows.find((row) => row.status === 'rejected' || row.status === 'returned');
  const current = rows.find((row) => row.status === 'in_progress');
  if (stopped) {
    return {
      stages,
      currentLabel: `${stopped.status === 'rejected' ? 'Rejected' : 'Returned'} at ${stopped.name}`,
      tone: stopped.status === 'rejected' ? 'bad' : 'warn',
    };
  }
  if (rows.every((row) => row.status === 'completed')) {
    return { stages, currentLabel: 'Completed', tone: 'good' };
  }
  if (current) {
    const activity = current.role === 'review'
      ? `${current.name} review`
      : `${current.name} ${current.role}`.trim();
    return { stages, currentLabel: `Currently in ${activity}`, tone: 'neutral' };
  }
  return { stages, currentLabel: '', tone: 'neutral' };
}
