import { LuCheck, LuX } from 'react-icons/lu';
import type {
     RequisitionRecord,
  RequisitionTracking,
  WorkflowRoute,
}
import type { WorkflowStage } from '../../types/requests.ts';

function StageMarker({ stage, number }: { stage: WorkflowStage; number: number }) {
  if (stage.status === 'completed') {
    return (
      <span className="request-stage-marker request-stage-marker--complete">
        <LuCheck size={14} aria-hidden="true" />
        <span className="sr-only">Completed</span>
      </span>
    );
  }
  if (stage.status === 'rejected') {
    return (
      <span className="request-stage-marker request-stage-marker--rejected">
        <LuX size={14} aria-hidden="true" />
        <span className="sr-only">Rejected</span>
      </span>
    );
  }
  return (
    <span
      className={`request-stage-marker ${stage.status === 'in_progress' ? 'request-stage-marker--active' : ''}`}
    >
      {number}
      <span className="sr-only">
        {stage.status === 'in_progress' ? 'In progress' : 'Not reached'}
      </span>
    </span>
  );
}

export default function ProgressTracker({
  stages,
  currentLabel,
  emptyMessage = 'No workflow stages are configured for this request. Its current status is shown above.',
}: {
  stages: WorkflowStage[];
  currentLabel?: string;
  emptyMessage?: string;
}) {
  return (
    <section className="request-progress-card" aria-labelledby="request-progress-title">
      <div className="request-progress-heading">
        <h2 id="request-progress-title">Request progress</h2>
        {currentLabel && (
          <span className={/returned|rejected|problem/i.test(currentLabel) ? 'is-rejected' : ''}>
            {currentLabel}
          </span>
        )}
      </div>
      {stages.length ? (
        <div className="request-stage-scroll">
          <ol className="request-stage-list">
            {stages.map((stage, index) => (
              <li
                key={`${stage.name}-${index}`}
                className={`request-stage request-stage--${stage.status}`}
                aria-current={stage.status === 'in_progress' ? 'step' : undefined}
              >
                {index > 0 && (
                  <span
                    aria-hidden="true"
                    className={`request-stage-connector ${stages[index - 1].status === 'completed' ? 'is-complete' : ''}`}
                  />
                )}
                <StageMarker stage={stage} number={index + 1} />
                <span className="request-stage-name">{stage.name}</span>
                <span className="request-stage-role">{stage.role || 'Procurement workflow'}</span>
                <span className="request-stage-date">
                  {stage.date ||
                    (stage.status === 'in_progress'
                      ? 'In progress'
                      : stage.status === 'completed'
                        ? 'Complete'
                        : stage.status === 'rejected'
                          ? 'Returned'
                          : 'Not reached')}
                </span>
              </li>
            ))}
          </ol>
        </div>
      ) : (
        <p className="request-progress-empty">{emptyMessage}</p>
      )}
      <div className="request-progress-legend" aria-label="Progress legend">
        <span><i className="is-complete" />Completed</span>
        <span><i className="is-current" />In progress</span>
        <span><i className="is-rejected" />Rejected</span>
        <span><i className="is-pending" />Not reached</span>
      </div>
      <p className="request-progress-footnote">
        Approval steps follow the current approval level. Procurement and delivery steps follow
        status changes recorded by the system.
      </p>
    </section>
  );
}
