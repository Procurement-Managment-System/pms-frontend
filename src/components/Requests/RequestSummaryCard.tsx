import type { ProcurementRequest } from '../../types/requests.ts';

export default function RequestSummaryCard({ request }: { request: ProcurementRequest }) {
  const { summary } = request;
  return (
    <section className="rounded-xl border border-white/5 bg-[#161b3d] p-5 text-sm text-slate-200">
      <h2 className="mb-3 text-lg font-semibold text-white">Request summary</h2>
      <dl className="space-y-3">
        <div><dt className="text-slate-400">Purpose</dt><dd>{summary.purpose}</dd></div>
        <div><dt className="text-slate-400">Description</dt><dd>{summary.description}</dd></div>
        <div>
          <dt className="text-slate-400">Items</dt>
          <dd><ul className="list-disc pl-5">{summary.items.map((i) => <li key={i.name}>{i.name} × {i.quantity}</li>)}</ul></dd>
        </div>
        {summary.notes && <div><dt className="text-slate-400">Additional information</dt><dd>{summary.notes}</dd></div>}
      </dl>
    </section>
  );
}
