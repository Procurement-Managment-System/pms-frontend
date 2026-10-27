export function DeliveryEvidenceCard() {
  return (
    <section className="rounded-xl border border-line bg-panel p-4">
      <h2 className="mb-3 text-[13px] font-semibold">Delivery evidence</h2>

      <div className="grid grid-cols-[84px_1fr] gap-x-3 text-xs">
        <span className="text-muted">PO-2602 v2</span>
        <span className="font-semibold">2 of 4 switches accepted; 1 damaged, 1 outstanding</span>
      </div>

      <p className="mt-2 text-xs text-muted">
        Inspection checklist, damage photos and the GRN are recorded by Store Manager.
        Procurement can view but not alter receipt evidence.
      </p>

      <button
        type="button"
        className="mt-3 rounded-lg border border-line bg-surface px-3 py-1.5 text-[11px] font-medium hover:bg-table"
      >
        Open fulfilment detail
      </button>
    </section>
  );
}
