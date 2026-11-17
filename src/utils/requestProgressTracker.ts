import { formatDay as formatStageDate } from './dateFormatters.ts';
import type {
  RequisitionRecord,
  RequisitionTracking,
  WorkflowRoute,
} from '../api/requisitions/requisitions.ts';
import type { WorkflowStage } from '../types/requests.ts';

type TrackerTone = 'good' | 'warn' | 'bad' | 'neutral';
type TrackerStatus =
  'completed' | 'in_progress' | 'returned' | 'rejected' | 'pending' | 'not_required';

const APPROVED_STATUSES = ['APPROVED', 'RECEIVED', 'DELIVERED', 'VERIFIED', 'DISPUTED'];

function summarise(stages: WorkflowStage[], approvalDone: boolean) {
  const stopped = stages.find(
    (stage) => stage.status === 'returned' || stage.status === 'rejected',
  );
  if (stopped)
    return {
      stages,
      currentLabel: `${stopped.status === 'returned' ? 'Returned' : 'Rejected'} at ${stopped.name}`,
      tone: 'bad' as const,
    };
  const current = stages.filter((stage) => stage.status === 'in_progress');
  if (current.length)
    return {
      stages,
      currentLabel: `In progress: ${current.map((stage) => stage.name).join(' and ')}`,
      tone: 'warn' as const,
    };
  if (
    approvalDone &&
    stages.length > 1 &&
    stages.every((stage) => stage.status === 'completed' || stage.status === 'not_required')
  )
    return { stages, currentLabel: 'Approval complete', tone: 'good' as const };
  return { stages, currentLabel: 'Awaiting approval', tone: 'neutral' as const };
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
  const rejected =
    status === 'REJECTED' || (status === 'DRAFT' && lastReview?.decision === 'rejected');
  const returned =
    !rejected &&
    (status === 'RETURNED' ||
      status === 'RETURNED_FOR_REVISION' ||
      (status === 'DRAFT' && Boolean(tracking?.needs_changes)));
  const underReview = status === 'SUBMITTED';

  // Tracking includes the full assigned chain, even for legacy requests without a route.
  if (tracking?.approval_stages?.length) {
    const definitions = [...tracking.approval_stages].sort((a, b) => a.order - b.order);
    const currentLevel = tracking.current_level ?? request.current_level ?? lastReview?.level;
    const returnedIndex = Math.max(
      0,
      definitions.findIndex((stage) => stage.id === currentLevel),
    );
    const stages: WorkflowStage[] = [
      {
        name: 'Requisition',
        role: 'Requester',
        date: formatStageDate(request.submitted_at),
        status: request.submitted_at
          ? 'completed'
          : status === 'DRAFT' && !returned
            ? 'in_progress'
            : 'pending',
      },
      ...definitions.map((stage, index): WorkflowStage => ({
        name: stage.name,
        role: stage.is_parallel
          ? `${stage.role || 'Review'} · Parallel review`
          : stage.role || 'Approval',
        date: formatStageDate(stage.acted_at),
        status:
          returned && index === returnedIndex
            ? 'returned'
            : stage.state === 'current'
              ? 'in_progress'
              : stage.state === 'completed'
                ? 'completed'
                : stage.state === 'rejected'
                  ? 'rejected'
                  : stage.state === 'not_required'
                    ? 'not_required'
                    : 'pending',
      })),
    ];
    return summarise(stages, approvalDone);
  }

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
      return (
        level === target ||
        name === target ||
        (target.includes('budget') && (level.includes('budget') || name.includes('budget'))) ||
        (target.includes('department') &&
          (level.includes('department') || name.includes('department'))) ||
        (target.includes('finance') && (level.includes('finance') || name.includes('finance'))) ||
        (target.includes('procurement') &&
          (level.includes('procurement') || name.includes('procurement')))
      );
    });
    if (matchingIndex >= 0) activeIndex = matchingIndex;
  }

  const rows: { name: string; role: string; date: string; status: TrackerStatus }[] = [
    {
      name: 'Requisition',
      role: 'submitted',
      date: formatStageDate(
        request.submitted_at || (rejected || returned ? request.created_at : null),
      ),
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

  if (!definitions.length)
    rows.push({
      name: tracking?.current_level_name || request.current_level_name || 'Approval review',
      role: 'Approval',
      date: '',
      status: rejected
        ? 'rejected'
        : returned
          ? 'returned'
          : underReview
            ? 'in_progress'
            : 'pending',
    });

  return summarise(rows, approvalDone);
}
