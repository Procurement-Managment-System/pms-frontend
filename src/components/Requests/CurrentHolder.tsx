import type { RequisitionRecord } from '../../api/requisitions/requisitions.ts';

/**
 * Who holds the request now and what they must do next, e.g. "Finance –
 * Martha · Check the budget and approve the request for Procurement."
 * (UAT 22 Dec, section 2). The server works it out; nothing is guessed here.
 */
export function CurrentHolder({ record }: { record: Pick<RequisitionRecord, 'current_holder'> }) {
  const holder = record.current_holder;
  if (!holder) return null;
  return (
    <section aria-label="Who has this request" className="rounded-lg border border-line bg-surface p-3 text-sm">
      <p className="m-0 text-xs font-semibold uppercase tracking-wide text-muted">Now with · {holder.stage}</p>
      <p className="m-0 mt-1 font-semibold text-content">
        {holder.label}{holder.more_people ? ' and others' : ''}
        {holder.people.length > 1 && !holder.claimed && <span className="font-normal text-muted"> (any one of them can act)</span>}
      </p>
      <p className="m-0 mt-1 text-muted">Next: {holder.next_action}</p>
    </section>
  );
}
