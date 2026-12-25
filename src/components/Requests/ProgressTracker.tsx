import { LuCheck, LuMinus, LuX } from 'react-icons/lu';
import type { WorkflowStage } from '../../types/requests.ts';
import './progressTracker.css';

type Status = 'completed' | 'in_progress' | 'returned' | 'rejected' | 'pending' | 'not_required';
const labels: Record<Status, string> = {
  completed: 'Completed',
  in_progress: 'In progress',
  pending: 'Awaiting',
  returned: 'Returned',
  rejected: 'Rejected',
  not_required: 'Not required',
};
function normalise(status: string): Status {
  return status in labels ? (status as Status) : 'pending';
}
export default function ProgressTracker({
  stages,
  currentLabel,
  tone = 'neutral',
  emptyMessage = 'Progress details are not available yet.',
  pendingApprovers,
  title = 'Request Progress',
}: {
  stages: WorkflowStage[];
  currentLabel?: string;
  tone?: 'good' | 'warn' | 'bad' | 'neutral';
  emptyMessage?: string;
  /** Names from the authorized tracking response, not a list of people inferred by role. */
  pendingApprovers?: string[];
  title?: string;
}) {
  const items = stages.map((stage) => ({ ...stage, status: normalise(stage.status) }));
  const legend: Status[] = ['completed', 'in_progress', 'pending'];
  for (const status of ['returned', 'rejected', 'not_required'] as const)
    if (items.some((stage) => stage.status === status)) legend.push(status);
  return (
    <section className="request-progress-tracker" aria-labelledby="request-progress-title">
      <header>
        <h2 id="request-progress-title">{title}</h2>
        {currentLabel && (
          <span className={`request-progress-summary tone-${tone}`}>{currentLabel}</span>
        )}
      </header>
      {pendingApprovers?.length ? (
        <p className="mb-0 mt-2 break-words text-sm text-muted">
          <strong className="text-content">Pending approvers: </strong>{pendingApprovers.join(', ')}
        </p>
      ) : null}
      {items.length ? (
        <ol className="request-progress-stages" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(110px, 1fr))` }}>
          {items.map((stage, index) => (
            <li
              key={`${stage.name}-${index}`}
              data-status={stage.status}
              aria-current={stage.status === 'in_progress' ? 'step' : undefined}
            >
              <span className="request-progress-marker" aria-hidden="true">
                {stage.status === 'completed' ? (
                  <LuCheck size={18} />
                ) : stage.status === 'rejected' ? (
                  <LuX size={18} />
                ) : stage.status === 'returned' ? (
                  '!'
                ) : stage.status === 'not_required' ? (
                  <LuMinus size={18} />
                ) : (
                  index + 1
                )}
              </span>
              <strong title={stage.name}>{stage.name}</strong>
              {stage.role && <span className="request-progress-role">{stage.role}</span>}
              <span className="request-progress-status">{stage.status === 'completed' && stage.date && stage.date !== '\u2014' ? stage.date : labels[stage.status]}</span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-sm text-muted">{emptyMessage}</p>
      )}
      <ul className="request-progress-legend" aria-label="Progress legend">
        {legend.map((status) => (
          <li key={status} data-status={status}>
            <i aria-hidden="true" />
            {status === 'in_progress' ? 'Current stage' : status === 'pending' ? 'Upcoming' : labels[status]}
          </li>
        ))}
      </ul>
    </section>
  );
}
