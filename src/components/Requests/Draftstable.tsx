import { useMemo, useState } from 'react';
import { LuPencil, LuSearch, LuTrash2 } from 'react-icons/lu';
import type { StoredDraft } from '../../data/draftStorage';

const PAGE_SIZE = 5;

interface Props { drafts: StoredDraft[]; onEdit: (d: StoredDraft) => void; onDelete: (d: StoredDraft) => void }

export default function DraftsTable({ drafts, onEdit, onDelete }: Props) {
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);

  const filtered = useMemo(
    () => drafts.filter((d) => `${d.title} ${d.id}`.toLowerCase().includes(q.toLowerCase())),
    [drafts, q],
  );
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const rows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const confirmDelete = (d: StoredDraft) => {
    if (window.confirm(`Delete draft "${d.title}"? This can't be undone.`)) onDelete(d);
  };

  return (
    <section className="rounded-xl border border-white/5 bg-[#161b3d] p-5">
      <h2 className="mb-4 text-lg font-semibold text-white">Drafts</h2>
      <div className="relative mb-4 max-w-sm">
        <LuSearch size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden />
        <input
          value={q}
          onChange={(e) => { setQ(e.target.value); setPage(1); }}
          placeholder="Search by title or draft ID"
          className="w-full rounded-lg border border-white/10 bg-[#0f1330] py-2 pl-9 pr-3 text-sm text-slate-200 focus:outline-none focus:ring-2 focus:ring-purple-500"
        />
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] text-left text-sm">
          <thead className="text-slate-400">
            <tr>{['Draft ID', 'Request', 'Last Updated', 'Items', 'Actions'].map((h) => <th key={h} className="py-3 font-medium">{h}</th>)}</tr>
          </thead>
          <tbody className="text-slate-200">
            {rows.map((d) => (
              <tr key={d.id} className="border-t border-white/5">
                <td className="py-3">{d.id}</td>
                <td>{d.title}</td>
                <td>{new Date(d.lastUpdated).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</td>
                <td>{d.itemCount}</td>
                <td>
                  <div className="flex gap-3">
                    <button aria-label={`Edit ${d.title}`} onClick={() => onEdit(d)} className="text-emerald-400 hover:text-emerald-300"><LuPencil size={16} /></button>
                    <button aria-label={`Delete ${d.title}`} onClick={() => confirmDelete(d)} className="text-rose-400 hover:text-rose-300"><LuTrash2 size={16} /></button>
                  </div>
                </td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={5} className="py-8 text-center text-slate-400">No drafts match your search.</td></tr>}
          </tbody>
        </table>
      </div>

      <div className="mt-4 flex items-center justify-between text-sm text-slate-400">
        <span>Showing {rows.length} of {filtered.length} drafts</span>
        <div className="flex items-center gap-2">
          <button disabled={page === 1} onClick={() => setPage(page - 1)} className="rounded-md px-3 py-1 hover:bg-white/5 disabled:opacity-40">Previous</button>
          <span className="rounded-md bg-purple-600 px-3 py-1 text-white">{page}</span>
          <button disabled={page === pages} onClick={() => setPage(page + 1)} className="rounded-md px-3 py-1 hover:bg-white/5 disabled:opacity-40">Next</button>
        </div>
      </div>
    </section>
  );
}
