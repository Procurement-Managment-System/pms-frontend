import type { RequisitionRecord } from '../../api/requisitions/requisitions.ts';

type ExceptionAuthorizationNoticeProps = Pick<
  RequisitionRecord,
  | 'workflow_route_is_exception'
  | 'exception_authorization_valid'
  | 'exception_reason'
  | 'exception_authorized_by'
  | 'exception_authorized_at'
  | 'exception_authorized_amount'
>;

const money = new Intl.NumberFormat('en-UG', {
  style: 'currency',
  currency: 'UGX',
  currencyDisplay: 'code',
  maximumFractionDigits: 0,
});

const dateTime = new Intl.DateTimeFormat('en-UG', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Africa/Kampala',
});

export function ExceptionAuthorizationNotice({
  workflow_route_is_exception,
  exception_authorization_valid,
  exception_reason,
  exception_authorized_by,
  exception_authorized_at,
  exception_authorized_amount,
}: ExceptionAuthorizationNoticeProps) {
  if (!workflow_route_is_exception) return null;

  const valid = exception_authorization_valid === true;
  const authorizationDate = exception_authorized_at
    ? new Date(exception_authorized_at)
    : null;
  const formattedAmount = exception_authorized_amount == null
    ? null
    : money.format(Number(exception_authorized_amount));

  return (
    <section
      aria-label="Exception authorization"
      className={`rounded-lg border p-3 text-xs ${valid
        ? 'border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-100'
        : 'border-rose-300 bg-rose-50 text-rose-950 dark:border-rose-800 dark:bg-rose-950/30 dark:text-rose-100'}`}
      role={valid ? 'status' : 'alert'}
    >
      <h3 className="m-0 text-sm font-bold">
        {valid ? 'Approved exception route' : 'Exception authorization needs verification'}
      </h3>
      <p className="mb-0 mt-1">
        {valid
          ? 'This request was independently authorized for Budget Holder review. Review the reason and request details before deciding.'
          : 'This request is marked as an exception route, but its authorization could not be verified. Do not approve it until the authorization is resolved.'}
      </p>
      {exception_reason && (
        <p className="mb-0 mt-2 whitespace-pre-wrap"><strong>Reason:</strong> {exception_reason}</p>
      )}
      <dl className="mb-0 mt-2 grid gap-x-4 gap-y-1 sm:grid-cols-3">
        {formattedAmount && <div><dt className="inline font-semibold">Authorized amount: </dt><dd className="inline">{formattedAmount}</dd></div>}
        {exception_authorized_by != null && <div><dt className="inline font-semibold">Authorized by account: </dt><dd className="inline">{exception_authorized_by}</dd></div>}
        {authorizationDate && !Number.isNaN(authorizationDate.getTime()) && (
          <div><dt className="inline font-semibold">Authorized: </dt><dd className="inline">{dateTime.format(authorizationDate)}</dd></div>
        )}
      </dl>
    </section>
  );
}
