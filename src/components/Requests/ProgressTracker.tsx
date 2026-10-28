import { LuCheck, LuX } from 'react-icons/lu';
import type { WorkflowStage } from '../../types/requests.ts';

type Tone = 'good' | 'warn' | 'bad' | 'neutral';
type Status = 'completed' | 'in_progress' | 'returned' | 'rejected' | 'pending';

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
        <h2 id="request-progress-title" className="text-base font-semibold text-content">Request Progress</h2>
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
    </section>
  );
}
