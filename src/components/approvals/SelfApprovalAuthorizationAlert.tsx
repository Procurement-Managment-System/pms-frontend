import { LuArrowLeft, LuShieldAlert } from 'react-icons/lu';

export interface SelfApprovalRequestDetails {
  requestId: string;
  title: string;
  requester: string;
  requestedAmount: string;
  department: string;
  currentApprovalStage: string;
}

interface SelfApprovalAuthorizationAlertProps {
  request: SelfApprovalRequestDetails;
  onBackToRequests: () => void;
}

const detailItems = (request: SelfApprovalRequestDetails) => [
  { label: 'Request ID', value: request.requestId },
  { label: 'Request title', value: request.title },
  { label: 'Requester', value: request.requester },
  { label: 'Requested amount', value: request.requestedAmount },
  { label: 'Department', value: request.department },
  { label: 'Current approval stage', value: request.currentApprovalStage },
];

/** Presentational separation-of-duties alert; caller decides when it applies. */
export function SelfApprovalAuthorizationAlert({
  request,
  onBackToRequests,
}: SelfApprovalAuthorizationAlertProps) {
  return (
    <section
      aria-labelledby="self-approval-alert-title"
      className="mx-auto w-full max-w-3xl rounded-2xl border border-rose-200 bg-panel p-4 text-content shadow-sm dark:border-rose-900/70 sm:p-6 lg:p-8"
      role="alert"
    >
      <div className="mx-auto flex max-w-xl flex-col items-center text-center">
        <span className="flex size-12 items-center justify-center rounded-full bg-rose-50 text-rose-700 ring-8 ring-rose-50/60 dark:bg-rose-950/50 dark:text-rose-300 dark:ring-rose-950/20 sm:size-14">
          <LuShieldAlert aria-hidden="true" size={25} />
        </span>
        <span className="mt-5 rounded-full bg-rose-50 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
          Approval blocked
        </span>
        <h1 className="mt-3 text-xl font-bold tracking-tight text-content sm:text-2xl" id="self-approval-alert-title">
          You cannot approve your own purchase request.
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
          To maintain financial controls and separation of duties, the person who submits a purchase request cannot approve that same request.
        </p>
        <p className="mt-2 text-sm font-medium text-content">
          Another authorised approver must review this request.
        </p>
      </div>

      <dl className="mt-6 grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
        {detailItems(request).map(({ label, value }) => (
          <div className="min-w-0 bg-panel px-3 py-3 sm:px-4" key={label}>
            <dt className="text-[10px] font-semibold uppercase tracking-wide text-muted">{label}</dt>
            <dd className="mt-1 break-words text-sm font-semibold text-content">{value || 'Unavailable'}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-5 flex justify-center">
        <button
          className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          onClick={onBackToRequests}
          type="button"
        >
          <LuArrowLeft aria-hidden="true" size={16} />
          Back to requests
        </button>
      </div>
    </section>
  );
}
