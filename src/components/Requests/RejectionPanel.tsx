import type { ProcurementRequest } from '../../types/requests.ts';

interface Props { request: ProcurementRequest; onBack: () => void }

export default function RejectionPanel({ request, onBack }: Props) {
  const r = request.rejection;
  if (!r) return null;
  return (
    <section className="rounded-xl border border-rose-500/20 bg-[#161b3d] p-5">
      <h2 className="text-lg font-semibold text-rose-400">Reason for rejection</h2>
      <p className="mt-2 text-sm text-slate-300">
        {r.by}, {r.role} · {new Date(r.at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}
      </p>
      <p className="mt-3 text-sm text-slate-200">{r.reason}</p>
      <p className="mt-3 text-sm text-slate-400">Current status: <span className="text-rose-400">{request.status}</span></p>
      <div className="mt-4 flex justify-end">
        <button onClick={onBack} className="rounded-lg bg-purple-600 px-4 py-2 text-sm font-medium text-white hover:bg-purple-500">Back to Requests</button>
      </div>
    </section>
  );
}
