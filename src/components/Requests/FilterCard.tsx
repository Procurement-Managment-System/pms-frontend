import MiniCalendar from './MiniCalendar';

const field = 'w-full rounded-lg border border-white/10 bg-[#0f1330] px-3 py-2 text-sm text-slate-200 focus:outline-none focus:ring-2 focus:ring-purple-500';

function Select({ label }: { label: string }) {
  return (
    <label className="block text-xs text-slate-400">
      {label}
      <select className={`${field} mt-1`} defaultValue="All"><option>All</option></select>
    </label>
  );
}

export default function FilterCard({ onFilter }: { onFilter?: () => void }) {
  return (
    <section className="flex flex-col gap-6 rounded-xl border border-white/5 bg-[#161b3d] p-5 lg:flex-row lg:justify-between">
      <div className="flex-1">
        <h2 className="mb-4 text-lg font-semibold text-white">Filter By</h2>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <label className="block text-xs text-slate-400">From<input type="date" className={`${field} mt-1`} /></label>
          <label className="block text-xs text-slate-400">To<input type="date" className={`${field} mt-1`} /></label>
          <Select label="Project" />
          <Select label="Department" />
          <Select label="Status Requests" />
          <div className="flex items-end">
            <button onClick={onFilter} className="w-full rounded-lg bg-purple-600 px-4 py-2 text-sm font-medium text-white hover:bg-purple-500">
              Filter
            </button>
          </div>
        </div>
      </div>
      <MiniCalendar />
    </section>
  );
}
