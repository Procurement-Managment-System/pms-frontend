import type { RequisitionRecord } from '../../api/requisitions/requisitions.ts';
import { EmergencyDueChip } from './EmergencyDueChip.tsx';
import { formatEmergencyNeededBy } from '../../utils/emergencyApproval.ts';

type Props = {
  requests: RequisitionRecord[];
  onReview: (request: RequisitionRecord) => void;
};

export function EmergencyApprovalBanner({ requests, onReview }: Props) {
  if (!requests.length) return null;

  return (
    <section
      role="alert"
      aria-label="Emergency approvals needing a decision"
      className="grid gap-3 rounded-xl border border-red-300 bg-red-50 p-4 text-red-950"
    >
      <p className="m-0 text-sm font-semibold">
        {requests.length} {requests.length === 1 ? 'emergency' : 'emergencies'} awaiting your decision
      </p>
      <ul className="m-0 grid list-none gap-2 p-0">
        {requests.map((request) => (
          <li key={request.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-red-200 pt-2 first:border-0 first:pt-0">
            <div className="flex min-w-0 flex-wrap items-center gap-2 text-xs">
              <strong className="truncate">REQ-{String(request.id).padStart(4, '0')} · {request.title}</strong>
              <span>Needed by {formatEmergencyNeededBy(request.required_date)}</span>
              <EmergencyDueChip requiredDate={request.required_date} />
            </div>
            <button
              type="button"
              className="shrink-0 rounded-lg border border-red-800 bg-red-800 px-3 py-2 text-xs font-semibold text-white hover:bg-red-900"
              onClick={() => onReview(request)}
            >
              Review now
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
