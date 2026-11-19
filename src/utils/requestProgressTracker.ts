import { formatDate } from '../lib/format/index.ts';

const formatStageDate = (value?: string | null) => formatDate(value, { missing: '' });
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

/** Add the operational milestones to the real, configured approval chain. */
export function buildRequestProgress(input: Parameters<typeof buildTrackerStages>[0]) {
  const approval = buildTrackerStages(input);
  const { request, tracking } = input;
  const stages = approval.stages.map((stage) => ({ ...stage }));
  const done = APPROVED_STATUSES.includes(request.status);
  const stopped = stages.some((stage) => ['returned', 'rejected'].includes(stage.status));
  const draft = request.status === 'DRAFT' && !stopped;
  const facts = tracking?.fulfilment;
  stages[0].role = draft ? 'not submitted' : 'submitted';
  if (draft) stages[0].status = 'in_progress';
  else if (done || stopped) stages[0].status = 'completed';
  if (done && !tracking?.approval_stages?.length && !input.route?.stages?.length)
    for (const stage of stages) if (stage.name === 'Approval review') stage.status = 'completed';
  const has = (pattern: RegExp) => stages.some((stage) => pattern.test(`${stage.name} ${stage.role}`));
  if (!has(/department|\bhead\b/i)) stages.splice(1, 0, { name: 'Department', role: '(if required)', status: done ? 'not_required' : 'pending' });
  if (!has(/budget|finance/i)) stages.splice(2, 0, { name: 'Budget / Finance', role: '(if required)', status: done ? 'not_required' : 'pending' });
  if (!has(/sourcing/i)) stages.push({
    name: 'Procurement', role: 'sourcing',
    status: facts?.order_issued_at || facts?.delivered_at ? 'completed' : done && !stopped ? 'in_progress' : 'pending',
  });
  if (!has(/\bcfo\b|chief financial/i)) stages.push({ name: 'CFO decision', role: '(if required)', status: done ? 'not_required' : 'pending' });
  const delivered = Boolean(facts?.delivered_at) || ['DELIVERED', 'VERIFIED', 'DISPUTED'].includes(request.status);
  const verified = Boolean(facts?.verified_at) || request.status === 'VERIFIED';
  stages.push(
    { name: 'Order / Contract', role: 'issued', date: formatStageDate(facts?.order_issued_at), status: facts?.order_issued_at ? 'completed' : delivered ? 'not_required' : 'pending' },
    { name: 'Goods / Service', role: 'fulfilled', date: formatStageDate(facts?.delivered_at), status: delivered ? 'completed' : facts?.order_issued_at ? 'in_progress' : 'pending' },
    { name: 'Delivery / Service', role: 'accepted', date: formatStageDate(facts?.verified_at), status: verified ? 'completed' : request.status === 'DISPUTED' ? 'returned' : delivered ? 'in_progress' : 'pending' },
  );
  // Historical statuses remain authoritative even when older records lack milestone dates.
  if (delivered) for (const stage of stages) if (stage.name === 'Procurement' && stage.role === 'sourcing') stage.status = 'completed';
  if (draft) return { stages, currentLabel: 'Draft — not submitted', tone: 'neutral' as const };
  if (request.status === 'DISPUTED') return { stages, currentLabel: 'Delivery issue reported', tone: 'bad' as const };
  if (verified) return { stages, currentLabel: 'Request completed', tone: 'good' as const };
  if (stopped) return { ...approval, stages };
  const current = stages.filter((stage) => stage.status === 'in_progress');
  return { stages, currentLabel: current.length ? `Currently in ${current.map((stage) => `${stage.name} ${stage.role === 'sourcing' ? 'sourcing' : 'review'}`).join(' and ')}` : approval.currentLabel, tone: current.length ? 'warn' as const : approval.tone };
}

export function requestProgressNotice(status: string, stages: WorkflowStage[], reason = '') {
  if (status === 'RETURNED' || status === 'RETURNED_FOR_REVISION') return { title: 'Your request needs changes', text: reason || 'Review the feedback, make the changes and resubmit your request.', tone: 'returned' };
  if (status === 'REJECTED') return { title: 'Your request was rejected', text: reason || 'You can send a message for clarification or make a new request.', tone: 'rejected' };
  if (status === 'DRAFT') return { title: 'Your request is a draft', text: 'Complete your request and submit it when you are ready.', tone: 'neutral' };
  if (status === 'VERIFIED') return { title: 'Your request is complete', text: 'Delivery or service acceptance has been confirmed.', tone: 'completed' };
  if (status === 'DISPUTED') return { title: 'A delivery issue was reported', text: 'The reported issue needs to be resolved before acceptance.', tone: 'returned' };
  if (status === 'DELIVERED') return { title: 'Your delivery is ready to confirm', text: 'Check the goods or service and confirm acceptance on the delivery page.', tone: 'review' };
  const current = stages.filter((stage) => stage.status === 'in_progress');
  if (current.some((stage) => stage.role === 'fulfilled')) return { title: 'Your order has been issued', text: 'The goods or service are awaiting fulfilment.', tone: 'review' };
  if (['APPROVED', 'RECEIVED'].includes(status)) return { title: 'Your request is with Procurement', text: 'Approval is complete. Procurement is arranging sourcing and the order.', tone: 'review' };
  const names = current.map((stage) => stage.name).join(' and ');
  return { title: 'Your request is being reviewed', text: `${names || 'Approval'} review is underway. Progress will update as each stage is completed.`, tone: 'review' };
}
