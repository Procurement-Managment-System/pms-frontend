import { LuCheck, LuX } from 'react-icons/lu';
import type {
     RequisitionRecord,
  RequisitionTracking,
  WorkflowRoute,
}from '../../api/requisitions/requisitions.ts';
import type { WorkflowStage } from '../../types/requests.ts';

type Tone = 'good' | 'warn' | 'bad' | 'neutral';
type Status = 'completed' | 'in_progress' | 'returned' | 'rejected' | 'pending';

const DEFAULT_APPROVALS = [
  { name: 'Department', role: 'review', levelName: 'Department' },
  { name: 'Budget / Finance', role: 'review', levelName: 'Budget / Finance' },
  { name: 'Procurement', role: 'sourcing', levelName: 'Procurement' },
  { name: 'CFO decision', role: '(if required)', levelName: 'CFO' },
];

const DEPARTMENT_HEAD_APPROVALS = [
  { name: 'Budget Holder', role: 'review', levelName: 'Budget Holder' },
  { name: 'Finance', role: 'review', levelName: 'Finance' },
  { name: 'Procurement', role: 'sourcing', levelName: 'Procurement' },
  { name: 'CFO decision', role: '(if required)', levelName: 'CFO' },
];

const APPROVED_STATUSES = ['APPROVED', 'RECEIVED', 'DELIVERED', 'VERIFIED', 'DISPUTED'];


function day(value?: string | null) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ''
    : new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).format(
        date,
      );
}


export function buildTrackerStages({
  request,
  tracking,
  route,
  isDepartmentHead,
}: {
  request: RequisitionRecord;
  tracking: RequisitionTracking | null;
  route: WorkflowRoute | null;
  isDepartmentHead?: boolean;
}): { stages: WorkflowStage[]; currentLabel: string; tone: Tone } {
  const reviews = tracking?.reviews ?? [];
  const approvals = reviews.filter((r) => r.decision === 'approved');
  const lastReview = tracking?.latest_review ?? reviews[reviews.length - 1] ?? null;
  const status = request.status;

  const approvalDone = APPROVED_STATUSES.includes(status);
  const rejected =
    status === 'REJECTED' || (status === 'DRAFT' && lastReview?.decision === 'rejected');
  const returned =
    !rejected &&
    (status === 'RETURNED_FOR_REVISION' || (status === 'DRAFT' && Boolean(tracking?.needs_changes)));
  const underReview = status === 'SUBMITTED';

  const isDhFlow =
    Boolean(isDepartmentHead) ||
    Boolean(request.current_level_name && /budget/i.test(request.current_level_name)) ||
    (typeof window !== 'undefined' && window.location.pathname.startsWith('/department-head'));

  const fallbackApprovals = isDhFlow ? DEPARTMENT_HEAD_APPROVALS : DEFAULT_APPROVALS;

  const defs = route?.stages?.length
    ? [...route.stages]
        .sort((a, b) => a.order - b.order)
        .map((s) => ({
          name: s.approval_level_name || s.name,
          role: s.is_required ? 'approval' : '(if required)',
          levelName: s.approval_level_name || s.name,
        }))
    : fallbackApprovals;

  let active = Math.min(approvals.length, defs.length - 1);
  if (underReview && request.current_level_name) {
    const target = request.current_level_name.trim().toLowerCase();
    const found = defs.findIndex((d) => {
      const dLevel = d.levelName.trim().toLowerCase();
      const dName = d.name.trim().toLowerCase();
      return (
        dLevel === target ||
        dName === target ||
        (target.includes('budget') && (dLevel.includes('budget') || dName.includes('budget'))) ||
        (target.includes('department') && (dLevel.includes('department') || dName.includes('department'))) ||
        (target.includes('finance') && (dLevel.includes('finance') || dName.includes('finance'))) ||
        (target.includes('procurement') && (dLevel.includes('procurement') || dName.includes('procurement')))
      );
    });
    if (found >= 0) active = found;
  }

  const rows: { name: string; role: string; date: string; status: Status }[] = [
    {
      name: 'Requisition',
      role: 'submitted',
      date: day(request.submitted_at),
      status: request.submitted_at ? 'completed' : 'pending',
    },
  ];

  defs.forEach((def, index) => {
    let s: Status = 'pending';
    let date = '';
    if (approvalDone || index < active) {
      s = 'completed';
      date = day(approvals[index]?.created_at);
    } else if (index === active) {
      if (rejected) {
        s = 'rejected';
        date = day(lastReview?.created_at);
      } else if (returned) {
        s = 'returned';
        date = day(request.returned_at || request.updated_at);
      } else if (underReview) s = 'in_progress';
    }
    rows.push({ name: def.name, role: def.role, date, status: s });
  });

  const rank =
    status === 'VERIFIED' ? 3 : status === 'DELIVERED' || status === 'DISPUTED' ? 2 : status === 'RECEIVED' ? 1 : 0;
  const after = [
    { name: 'Order / Contract', role: 'issued' },
    { name: 'Goods / Service', role: 'fulfilled' },
    { name: 'Delivery / Service', role: 'accepted' },
  ];
  let marked = false;
  after.forEach((stage, index) => {
    let s: Status = 'pending';
    if (rank > index) s = 'completed';
    else if (approvalDone && !marked) {
      marked = true;
      s = status === 'DISPUTED' && index === 2 ? 'rejected' : 'in_progress';
    }
    rows.push({ ...stage, role: s === 'rejected' ? 'issue reported' : stage.role, date: '', status: s });
  });

  const stages = rows as unknown as WorkflowStage[];
  const stopped = rows.find((r) => r.status === 'rejected' || r.status === 'returned');
  const current = rows.find((r) => r.status === 'in_progress');

  if (stopped) {
    return {
      stages,
      currentLabel: `${stopped.status === 'rejected' ? 'Rejected' : 'Returned'} at ${stopped.name}`,
      tone: stopped.status === 'rejected' ? 'bad' : 'warn',
    };
  }
  if (rows.every((r) => r.status === 'completed')) {
    return { stages, currentLabel: 'Completed', tone: 'good' };
  }
  if (current) return { stages, currentLabel: `In progress: ${current.name}`, tone: 'neutral' };
  return { stages, currentLabel: '', tone: 'neutral' };
}


const circle: Record<Status, string> = {
  completed: 'bg-emerald-500 text-white',
  in_progress: 'bg-amber-500 text-white ring-4 ring-amber-500/25',
  returned: 'bg-orange-500 text-white',
  rejected: 'bg-rose-500 text-white',
  pending: 'border border-line bg-surface text-muted',
};
const dateColor: Record<Status, string> = {
  completed: 'text-emerald-600 dark:text-emerald-300',
  in_progress: 'text-amber-600 dark:text-amber-300',
  returned: 'text-orange-600 dark:text-orange-300',
  rejected: 'text-rose-600 dark:text-rose-300',
  pending: 'text-muted',
};
const dot: Record<Status, string> = {
  completed: 'bg-emerald-500',
  in_progress: 'bg-amber-500',
  returned: 'bg-orange-500',
  rejected: 'bg-rose-500',
  pending: 'bg-slate-400',
};
const legendText: Record<Status, string> = {
  completed: 'Completed',
  in_progress: 'In progress',
  returned: 'Returned',
  rejected: 'Rejected',
  pending: 'Not reached',
};
const toneText: Record<Tone, string> = {
  good: 'text-emerald-600 dark:text-emerald-300',
  warn: 'text-amber-600 dark:text-amber-300',
  bad: 'text-rose-600 dark:text-rose-300',
  neutral: 'text-muted',
};

function normalise(status: string): Status {
  return (['completed', 'in_progress', 'returned', 'rejected'].includes(status)
    ? status
    : 'pending') as Status;
}


function Marker({ status, number }: { status: Status; number: number }) {
  return (
    <span
      className={`relative z-10 flex h-8 w-8 items-center justify-center rounded-full text-xs font-semibold ${circle[status]}`}
    >
      {status === 'completed' ? (
        <LuCheck size={16} aria-hidden="true" />
      ) : status === 'rejected' ? (
        <LuX size={16} aria-hidden="true" />
      ) : status === 'returned' ? (
        <span aria-hidden="true">!</span>
      ) : (
        <span aria-hidden="true">{number}</span>
      )}
      <span className="sr-only">{legendText[status]}</span>
    </span>
  );
}


export default function ProgressTracker({
  stages,
  currentLabel,
  tone,
  emptyMessage = 'No stages available please try again later.',
}: {
  stages: WorkflowStage[];
  currentLabel?: string;
  tone?: Tone;
  emptyMessage?: string;
}) {

   const items = stages.map((stage) => ({ stage, status: normalise(String(stage.status)) }));
  const labelTone: Tone =
    tone ?? (/returned|rejected|problem/i.test(currentLabel ?? '') ? 'bad' : 'neutral');
  const legend = (Object.keys(legendText) as Status[]).filter(
    (s) => s === 'pending' || items.some((i) => i.status === s),
  );

  return (
    <section className="rounded-xl border border-line bg-panel p-5 text-content" aria-labelledby="request-progress-title">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <h2 id="request-progress-title" className="text-base font-semibold text-content">Request progress</h2>
        {currentLabel && (
          <span className={`text-sm font-medium ${toneText[labelTone]}`} >
            {currentLabel}
          </span>
        )}
      </div>
      {items.length ? (
        <div className="overflow-x-auto pb-1">
          <ol className="m-0 flex min-w-[760px] list-none p-0">
            {items.map(({ stage, status }, index) => (
              <li
                key={`${stage.name}-${index}`}
                className="relative flex flex-1 flex-col items-center px-1 text-center"
                aria-current={status === 'in_progress' ? 'step' : undefined}
              >
                {index < items.length - 1 && (
                  <span
                    aria-hidden="true"
                    className={`absolute left-1/2 top-4 h-0.5 w-full -translate-y-1/2 ${status === 'completed' ? 'bg-emerald-500' : 'bg-line'}`}
                  />
                )}
                <Marker status={status} number={index + 1} />
                <span className="mt-2 text-xs font-semibold leading-tight text-content">{stage.name}</span>
                <span className="text-xs leading-tight text-muted">{stage.role || 'Procurement workflow'}</span>
                <span className={`mt-1 text-[11px] font-medium ${dateColor[status]}`}>
                  {status === 'pending' ? 'Not reached' :
                  stage.date ||
                    (stage.status === 'in_progress'
                      ? 'In progress'
                      : stage.status === 'completed'
                        ? 'Complete'
                        : stage.status === 'rejected'
                          ? 'Returned'
                          : 'Rejected')}
                </span>
              </li>
            ))}
          </ol>
        </div>
      ) : (
        <p className="text-sm text-muted">{emptyMessage}</p>
      )}

      <ul
      className="m-0 mt-4 flex list-none flex-wrap gap-x-5 gap-y-1 p-0 text-xs text-muted" aria-label="Progress legend">
        
        {legend.map((s) => (
          <li key={s} className="flex items-center gap-1.5">
            <span aria-hidden="true" className={`h-2 w-2 rounded-full ${dot[s]}`} />
            {legendText[s]}
          </li>
        ))}
      </ul>
      <p className="request-progress-footnote">
        Approval steps follow the current approval level. Procurement and delivery steps follow
        status changes recorded by the system.
      </p>
    </section>
  );
}
