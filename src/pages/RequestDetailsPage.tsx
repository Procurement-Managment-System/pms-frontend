import { useEffect, useState } from 'react';
import { LuArrowLeft, LuCheck, LuCircle, LuTriangleAlert } from 'react-icons/lu';
import { requisitionsApi, type RequisitionRecord, type WorkflowRoute } from '../api/requisitions';
import '../styles/requests.css';

interface RequestDetailsPageProps {
  requestId: number;
  onBack: () => void;
}

function formatDate(value: string | null) {
  if (!value) return 'Not submitted';
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value));
}

export function RequestDetailsPage({ requestId, onBack }: RequestDetailsPageProps) {
  const [record, setRecord] = useState<RequisitionRecord | null>(null);
  const [route, setRoute] = useState<WorkflowRoute | null>(null);
  const [revision, setRevision] = useState(0);
  const [loadedRequestKey, setLoadedRequestKey] = useState('');
  const [error, setError] = useState<{ requestId: number; message: string } | null>(null);
  const requestKey = `${requestId}:${revision}`;

  useEffect(() => {
    const controller = new AbortController();
    requisitionsApi
      .get(requestId, controller.signal)
      .then(async (result) => {
        if (controller.signal.aborted) return;
        setRecord(result);
        if (result.workflow_route) {
          try {
            const workflow = await requisitionsApi.getWorkflowRoute(
              result.workflow_route,
              controller.signal,
            );
            if (!controller.signal.aborted) setRoute(workflow);
          } catch (reason: unknown) {
            if (!controller.signal.aborted)
              setError({
                requestId,
                message: `Request details loaded, but workflow stages could not be retrieved: ${
                  reason instanceof Error ? reason.message : 'Please try again.'
                }`,
              });
          }
        }
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted)
          setError({
            requestId,
            message: reason instanceof Error ? reason.message : 'Unable to load this request.',
          });
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadedRequestKey(requestKey);
      });
    return () => controller.abort();
  }, [requestId, requestKey]);

  const activeRecord = record?.id === requestId ? record : null;
  const activeRoute = activeRecord && activeRecord.workflow_route === route?.id ? route : null;
  const loading = loadedRequestKey !== requestKey;
  const visibleError = error?.requestId === requestId ? error.message : '';
  const activeStageIndex =
    activeRoute?.stages.findIndex(
      (stage) =>
        stage.approval_level_name === activeRecord?.current_level_name ||
        stage.name === activeRecord?.current_level_name,
    ) ?? -1;
  const isDraft = activeRecord?.status === 'DRAFT';
  const isDelivered = activeRecord?.status === 'DELIVERED';
  const stages = activeRoute?.stages ?? [];

  return (
    <section className="requests-page request-details-page" aria-labelledby="request-details-title">
      <button type="button" className="request-back-button" onClick={onBack}>
        <LuArrowLeft size={15} aria-hidden="true" /> Back to Requests
      </button>
      <header className="requests-heading request-details-heading">
        <div>
          <h1 id="request-details-title">Request Details</h1>
          <p>
            {activeRecord
              ? `REQ-${String(activeRecord.id).padStart(4, '0')} / ${activeRecord.title}`
              : `REQ-${String(requestId).padStart(4, '0')} · Track request progress and details.`}
          </p>
        </div>
      </header>

      {loading && (
        <div className="requests-message" role="status">
          Loading request details…
        </div>
      )}
      {visibleError && !loading && (
        <div className="requests-message requests-message--error" role="alert">
          <span>{visibleError}</span>
          <button
            type="button"
            className="secondary-button"
            onClick={() => {
              setError(null);
              setRevision((current) => current + 1);
            }}
          >
            Try again
          </button>
        </div>
      )}

      {activeRecord && (
        <>
          <section className="requests-detail-summary requests-panel">
            <div>
              <h2>{activeRecord.title}</h2>
              <p>
                Submitted by staff member #{activeRecord.requester}{' '}
                <span aria-hidden="true">•</span> {activeRecord.department_name}{' '}
                <span aria-hidden="true">•</span> {activeRecord.request_type_display}
              </p>
              <p>
                Created {formatDate(activeRecord.created_at)}
                {activeRecord.submitted_at && (
                  <>
                    {' '}
                    <span aria-hidden="true">•</span> Submitted{' '}
                    {formatDate(activeRecord.submitted_at)}
                  </>
                )}
              </p>
            </div>
            <div className="requests-detail-status">
              <span
                className={`request-status request-status--${activeRecord.status.toLowerCase()}`}
              >
                {activeRecord.status_display}
              </span>
              {activeRecord.workflow_route_name && (
                <small>
                  {activeRecord.is_emergency ? 'Expedited approval · ' : ''}
                  {activeRecord.workflow_route_name}
                </small>
              )}
            </div>
          </section>

          {isDelivered && (
            <section className="requests-panel requests-progress-panel" aria-labelledby="delivery-status-title">
              <div className="requests-panel-heading">
                <div>
                  <h2 id="delivery-status-title">Delivery status</h2>
                  <p>
                    {activeRecord.delivery_verification_status === 'CONFIRMED'
                      ? 'You confirmed that this delivery is correct.'
                      : activeRecord.delivery_verification_status === 'PROBLEM_REPORTED'
                        ? 'You reported a problem with this delivery.'
                        : 'Delivery was recorded; your verification is pending.'}
                  </p>
                </div>
                <span className="request-status request-status--delivered">Delivered</span>
              </div>
              {activeRecord.delivered_at && (
                <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
                  Recorded {formatDate(activeRecord.delivered_at)}
                </p>
              )}
              {activeRecord.delivery_problem_report && (
                <p className="requests-emergency-note">
                  <strong>Reported problem:</strong> {activeRecord.delivery_problem_report}
                </p>
              )}
            </section>
          )}

          <section
            className="requests-panel requests-progress-panel"
            aria-labelledby="request-progress-title"
          >
            <div className="requests-panel-heading">
              <div>
                <h2 id="request-progress-title">Request progress</h2>
                <p>
                  {isDelivered
                    ? 'The goods or services have been delivered.'
                    : isDraft
                    ? 'This request is saved as a draft and has not entered the approval workflow.'
                    : activeRecord.current_level_name
                      ? `Currently awaiting ${activeRecord.current_level_name}.`
                      : 'Submitted for review; no active approval level is recorded.'}
                </p>
              </div>
              {activeRecord.is_emergency && (
                <span className="requests-emergency-tag">
                  <LuTriangleAlert size={13} /> Emergency
                </span>
              )}
            </div>
            <ol className="requests-timeline">
              <li className="is-complete">
                <span className="requests-timeline-icon">
                  <LuCheck size={15} aria-hidden="true" />
                </span>
                <strong>Request created</strong>
                <small>{formatDate(activeRecord.created_at)}</small>
              </li>
              <li className={isDraft ? 'is-current' : 'is-complete'}>
                <span className="requests-timeline-icon">
                  {isDraft ? (
                    <LuCircle size={14} aria-hidden="true" />
                  ) : (
                    <LuCheck size={15} aria-hidden="true" />
                  )}
                </span>
                <strong>Submitted</strong>
                <small>{formatDate(activeRecord.submitted_at)}</small>
              </li>
              {stages.length
                ? stages.map((stage, index) => {
                    const current = !isDraft && index === activeStageIndex;
                    const complete = !isDraft && activeStageIndex > index;
                    return (
                      <li
                        key={stage.id}
                        className={complete ? 'is-complete' : current ? 'is-current' : ''}
                      >
                        <span className="requests-timeline-icon">
                          {complete ? (
                            <LuCheck size={15} aria-hidden="true" />
                          ) : (
                            <span>{index + 1}</span>
                          )}
                        </span>
                        <strong>{stage.name}</strong>
                        <small>
                          {complete ? 'Complete' : current ? 'In progress' : 'Awaiting'}
                          {stage.is_parallel ? ' · Parallel stage' : ''}
                        </small>
                      </li>
                    );
                  })
                : !isDraft && (
                    <li className="is-current">
                      <span className="requests-timeline-icon">
                        <LuCircle size={14} aria-hidden="true" />
                      </span>
                      <strong>{activeRecord.current_level_name ?? 'Approval review'}</strong>
                      <small>
                        {activeRecord.current_level_name
                          ? 'In progress'
                          : 'Awaiting workflow assignment'}
                      </small>
                    </li>
                  )}
              {stages.length > 0 && !isDraft && activeStageIndex === -1 && (
                <li className="is-current">
                  <span className="requests-timeline-icon">
                    <LuCircle size={14} aria-hidden="true" />
                  </span>
                  <strong>{activeRecord.current_level_name ?? 'Approval review'}</strong>
                  <small>
                    {activeRecord.current_level_name
                      ? 'In progress'
                      : 'Awaiting workflow assignment'}
                  </small>
                </li>
              )}
            </ol>
            {activeRecord.is_emergency && activeRecord.emergency_justification && (
              <p className="requests-emergency-note">
                <strong>Emergency justification:</strong> {activeRecord.emergency_justification}
              </p>
            )}
          </section>

          <section className="requests-panel requests-line-items">
            <div className="requests-panel-heading">
              <div>
                <h2>Request summary</h2>
                <p>
                  {activeRecord.items.length} line{' '}
                  {activeRecord.items.length === 1 ? 'item' : 'items'}
                </p>
              </div>
            </div>
            {activeRecord.items.length ? (
              <ul>
                {activeRecord.items.map((item) => (
                  <li key={item.id}>
                    <div>
                      <strong>{item.catalogue_item_name}</strong>
                      {item.notes && <p>{item.notes}</p>}
                    </div>
                    <span>Quantity: {item.quantity}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p>No items have been added to this request.</p>
            )}
          </section>
        </>
      )}
    </section>
  );
}
