export function DeliveryEvidenceCard() {
  return (
    <section className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
      <h2 className="mb-3 text-[13px] font-semibold">Delivery evidence</h2>

      <div className="grid grid-cols-[84px_1fr] gap-x-3 text-xs">
        <span className="text-slate-500 dark:text-slate-400">PO-2602 v2</span>
        <span className="font-semibold">2 of 4 switches accepted; 1 damaged, 1 outstanding</span>
      </div>

      <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
        Inspection checklist, damage photos and the GRN are recorded by Store Manager.
        Procurement can view but not alter receipt evidence.
      </p>

      <button
        type="button"
        className="mt-3 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-medium hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800"
      >
        Open fulfilment detail
      </button>
    </section>
  );
}