import { useEffect, useState } from 'react';
import { LuArrowLeft, LuCheck, LuCircleAlert, LuPackageCheck, LuTruck } from 'react-icons/lu';
import { deliveriesApi, type DeliveryRecord } from '../api/requests/deliveries.ts';
import { requisitionsApi, type RequisitionRecord } from '../api/requisitions/requisitions.ts';

interface DeliveryDetailsPageProps {
  requisitionId: number;
  onBack: () => void;
  onViewRequest: (requestId: number) => void;
}

function formatDate(value: string | null) {
  if (!value) return 'Not recorded';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Not recorded'
    : new Intl.DateTimeFormat('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }).format(date);
}

export function DeliveryDetailsPage({
  requisitionId,
  onBack,
  onViewRequest,
}: DeliveryDetailsPageProps) {
  const [delivery, setDelivery] = useState<DeliveryRecord | null>(null);
  const [requisition, setRequisition] = useState<RequisitionRecord | null>(null);
  const [loadedKey, setLoadedKey] = useState('');
  const [loadError, setLoadError] = useState<{ key: string; message: string } | null>(null);
  const [actionError, setActionError] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const [problemReason, setProblemReason] = useState('');
  const [showProblemForm, setShowProblemForm] = useState(false);
  const [success, setSuccess] = useState('');
  const [revision, setRevision] = useState(0);
  const deliveryKey = `${requisitionId}:${revision}`;

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      deliveriesApi.getForRequisition(requisitionId, controller.signal),
      requisitionsApi.get(requisitionId, controller.signal),
    ])
      .then(([deliveryResult, requisitionResult]) => {
        if (!controller.signal.aborted) {
          setDelivery(deliveryResult);
          setRequisition(requisitionResult);
          setLoadError(null);
        }
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted)
          setLoadError({
            key: deliveryKey,
            message: reason instanceof Error ? reason.message : 'Unable to load delivery details.',
          });
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadedKey(deliveryKey);
      });
    return () => controller.abort();
  }, [requisitionId, deliveryKey]);

  async function saveVerification(operation: () => Promise<DeliveryRecord>, message: string) {
    setActionBusy(true);
    setActionError('');
    setSuccess('');
    try {
      const updated = await operation();
      setDelivery(updated);
      setShowProblemForm(false);
      setProblemReason('');
      setSuccess(message);
      window.dispatchEvent(
        new CustomEvent('greenhill:records-changed', {
          detail: { path: '/api/requisitions/' },
        }),
      );
    } catch (reason: unknown) {
      setActionError(reason instanceof Error ? reason.message : 'Unable to save your response.');
    } finally {
      setActionBusy(false);
    }
  }

  const activeDelivery = delivery?.requisition === requisitionId ? delivery : null;
  const activeRequisition = requisition?.id === requisitionId ? requisition : null;
  const loading = loadedKey !== deliveryKey;
  const error = loadError?.key === deliveryKey ? loadError.message : '';
  const canVerify = activeDelivery?.verification === 'pending';

  return (
    <section
      className="mx-auto w-full max-w-4xl space-y-5 px-4 py-5 sm:px-6"
      aria-labelledby="delivery-title"
    >
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm font-semibold text-indigo-500 hover:text-indigo-400"
      >
        <LuArrowLeft size={16} aria-hidden="true" /> Back
      </button>

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-emerald-500">
            Delivery verification
          </p>
          <h1 id="delivery-title" className="mt-1 text-2xl font-bold">
            Delivery details
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Review what was recorded and confirm receipt or report a problem.
          </p>
        </div>
        {activeDelivery && (
          <span className="rounded-full bg-emerald-500/10 px-3 py-1.5 text-sm font-semibold text-emerald-600 dark:text-emerald-300">
            {activeDelivery.verification === 'confirmed'
              ? 'Confirmed'
              : activeDelivery.verification === 'disputed'
                ? 'Problem reported'
                : 'Awaiting your response'}
          </span>
        )}
      </header>

      {loading && (
        <div role="status" className="rounded-xl border border-slate-200 p-5 dark:border-slate-700">
          Loading delivery details…
        </div>
      )}
      {!loading && error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-300 bg-rose-50 p-4 text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200"
        >
          <p>{error}</p>
          <button
            type="button"
            className="rounded-lg border px-3 py-2 text-sm font-semibold"
            onClick={() => setRevision((value) => value + 1)}
          >
            Try again
          </button>
        </div>
      )}

      {!loading && !error && activeDelivery && activeRequisition && (
        <>
          {success && (
            <p
              role="status"
              className="rounded-lg bg-emerald-500/10 p-3 text-sm text-emerald-700 dark:text-emerald-300"
            >
              {success}
            </p>
          )}
          {actionError && (
            <p
              role="alert"
              className="rounded-lg bg-rose-500/10 p-3 text-sm text-rose-700 dark:text-rose-300"
            >
              {actionError}
            </p>
          )}

          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-[#20263A]">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold">
                  {activeDelivery.requisition_title ||
                    `Request REQ-${String(activeDelivery.requisition).padStart(4, '0')}`}
                </h2>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  Delivery #{activeDelivery.id}
                </p>
              </div>
              <button
                type="button"
                className="text-sm font-semibold text-indigo-500 hover:text-indigo-400"
                onClick={() => onViewRequest(activeDelivery.requisition)}
              >
                View requisition
              </button>
            </div>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="flex items-start gap-3">
                <LuTruck className="mt-0.5 text-emerald-500" size={18} aria-hidden="true" />
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Delivered on</p>
                  <p className="mt-1 font-medium">{formatDate(activeDelivery.delivered_at)}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <LuPackageCheck className="mt-0.5 text-emerald-500" size={18} aria-hidden="true" />
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Received by</p>
                  <p className="mt-1 font-medium">Staff member #{activeDelivery.recorded_by}</p>
                </div>
              </div>
            </div>
            {activeDelivery.notes && (
              <p className="mt-4 border-t border-slate-200 pt-3 text-sm dark:border-slate-700">
                <strong>Delivery notes:</strong> {activeDelivery.notes}
              </p>
            )}
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-[#20263A]">
            <h2 className="text-base font-semibold">Items recorded as delivered</h2>
            {activeRequisition.items.length ? (
              <ul className="mt-4 divide-y divide-slate-200 dark:divide-slate-700">
                {activeRequisition.items.map((item) => (
                  <li
                    key={item.id}
                    className="flex flex-wrap items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div>
                      <p className="font-medium">{item.catalogue_item_name}</p>
                      {item.notes && (
                        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                          {item.notes}
                        </p>
                      )}
                    </div>
                    <span className="text-sm text-slate-500 dark:text-slate-400">
                      Quantity: {item.quantity}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
                No delivery line items were recorded.
              </p>
            )}
          </section>

          {activeDelivery.verification === 'disputed' && activeDelivery.problem_report && (
            <section className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-100">
              <h2 className="font-semibold">Reported problem</h2>
              <p className="mt-1 whitespace-pre-wrap text-sm">{activeDelivery.problem_report}</p>
              {activeDelivery.verified_at && (
                <p className="mt-2 text-xs opacity-75">
                  Reported {formatDate(activeDelivery.verified_at)}
                </p>
              )}
            </section>
          )}

          {canVerify && (
            <section className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-5 dark:border-indigo-900 dark:bg-indigo-950/20">
              <h2 className="font-semibold">Is this delivery correct?</h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                Confirm if the recorded items and quantities are correct, or tell us what needs
                attention.
              </p>
              {showProblemForm ? (
                <form
                  className="mt-4 space-y-3"
                  onSubmit={(event) => {
                    event.preventDefault();
                    const reason = problemReason.trim();
                    if (!reason) {
                      setActionError('Enter a reason before reporting a problem.');
                      return;
                    }
                    void saveVerification(
                      () => deliveriesApi.reportProblem(activeDelivery.requisition, reason),
                      'Your delivery problem was reported.',
                    );
                  }}
                >
                  <label htmlFor="delivery-problem" className="block text-sm font-medium">
                    Describe the problem <span aria-hidden="true">*</span>
                  </label>
                  <textarea
                    id="delivery-problem"
                    required
                    rows={4}
                    maxLength={2000}
                    value={problemReason}
                    onChange={(event) => setProblemReason(event.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white p-3 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-600 dark:bg-[#171B2B] dark:text-white"
                    placeholder="For example, an item is missing or damaged."
                  />
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="submit"
                      disabled={actionBusy}
                      className="rounded-lg bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-500 disabled:opacity-50"
                    >
                      {actionBusy ? 'Submitting…' : 'Submit report'}
                    </button>
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() => {
                        setShowProblemForm(false);
                        setActionError('');
                      }}
                      className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold disabled:opacity-50 dark:border-slate-600"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() =>
                      void saveVerification(
                        () => deliveriesApi.confirm(activeDelivery.requisition),
                        'Delivery confirmed successfully.',
                      )
                    }
                    className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                  >
                    <LuCheck size={16} aria-hidden="true" />{' '}
                    {actionBusy ? 'Saving…' : 'Confirm delivery'}
                  </button>
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => setShowProblemForm(true)}
                    className="inline-flex items-center gap-2 rounded-lg border border-rose-300 px-4 py-2.5 text-sm font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50 dark:border-rose-900 dark:text-rose-300 dark:hover:bg-rose-950/30"
                  >
                    <LuCircleAlert size={16} aria-hidden="true" /> Report a problem
                  </button>
                </div>
              )}
            </section>
          )}

          {activeDelivery.verification === 'confirmed' && (
            <p className="rounded-lg bg-emerald-500/10 p-3 text-sm text-emerald-700 dark:text-emerald-300">
              You confirmed this delivery
              {activeDelivery.verified_at ? ` on ${formatDate(activeDelivery.verified_at)}` : ''}.
            </p>
          )}
        </>
      )}
    </section>
  );
}
