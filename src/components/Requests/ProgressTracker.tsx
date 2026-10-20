import { LuCheck, LuX } from 'react-icons/lu';
import type { WorkflowStage } from '../../types/requests.ts';

function Dot({ s, n }: { s: WorkflowStage['status']; n: number }) {
  if (s === 'completed') return <span className="grid h-9 w-9 place-items-center rounded-full bg-emerald-500 text-white"><LuCheck size={18} /></span>;
  if (s === 'rejected') return <span className="grid h-9 w-9 place-items-center rounded-full bg-rose-500 text-white"><LuX size={18} /></span>;
  return <span className="grid h-9 w-9 place-items-center rounded-full bg-slate-600 text-sm text-slate-200">{n}</span>;
}

export default function ProgressTracker({ stages }: { stages: WorkflowStage[] }) {
  return (
    <section className="rounded-xl border border-white/5 bg-[#161b3d] p-5">
      <h2 className="mb-5 text-lg font-semibold text-white">Request progress</h2>
      <div className="overflow-x-auto pb-2">
        <ol className="flex min-w-[900px]">
          {stages.map((st, i) => (
            <li key={st.name} className="relative flex flex-1 flex-col items-center px-1 text-center">
              {i > 0 && (
                <span className={`absolute right-1/2 top-[18px] h-0.5 w-full ${stages[i - 1].status === 'completed' && st.status !== 'not_reached' ? 'bg-emerald-500' : 'bg-slate-600'}`} />
              )}
              <span className="relative z-10"><Dot s={st.status} n={i + 1} /></span>
              <p className="mt-2 text-xs font-medium text-slate-200">{st.name}</p>
              {st.status !== 'not_reached' && (
                <p className="mt-1 text-[11px] text-slate-400">{st.role}<br />{st.date}</p>
              )}
            </li>
          ))}
        </ol>
      </div>
      <div className="mt-4 flex gap-5 text-xs text-slate-400">
        <span className="flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-full bg-emerald-500" />Completed</span>
        <span className="flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-full bg-rose-500" />Rejected</span>
        <span className="flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-full bg-slate-600" />Not reached</span>
      </div>
    </section>
  );
}
