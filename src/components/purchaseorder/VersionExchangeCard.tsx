export function VersionsExchangeCard() {
  return (
    <section className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
      <h2 className="mb-3 text-[13px] font-semibold">Versions and exchange state</h2>

      <p className="text-xs text-slate-600 dark:text-slate-300">
        PO-2602 v1 was superseded after an authorized specification amendment. Version 2 carries
        its own approval and supplier acceptance record.
      </p>

      <dl className="mt-3 space-y-1.5 text-xs">
        <div className="grid grid-cols-[110px_1fr] gap-x-3">
          <dt className="text-slate-500 dark:text-slate-400">Pending</dt>
          <dd className="font-semibold">Exchange sent; confirmation not yet received</dd>
        </div>
        <div className="grid grid-cols-[110px_1fr] gap-x-3">
          <dt className="text-slate-500 dark:text-slate-400">Confirmed / Failed</dt>
          <dd className="font-semibold">SAGE reference retained / error logged for retry</dd>
        </div>
      </dl>
    </section>
  );
}