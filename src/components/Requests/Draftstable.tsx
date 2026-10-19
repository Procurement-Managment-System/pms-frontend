import { useMemo, useState } from 'react';
import { LuPencil, LuSearch, LuTrash2 } from 'react-icons/lu';
import type { StoredDraft } from '../../data/draftStorage';

const PAGE_SIZE = 5;

interface Props {
  drafts: StoredDraft[];
  onEdit: (d: StoredDraft) => void;
  onDelete: (d: StoredDraft) => void;
}

export default function DraftsTable({ drafts, onEdit, onDelete }: Props) {
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);

  const filtered = useMemo(
    () => drafts.filter((d) => `${d.title} ${d.id}`.toLowerCase().includes(q.toLowerCase())),
    [drafts, q],
  );
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pages);
  const rows = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const confirmDelete = (d: StoredDraft) => {
    if (window.confirm(`Delete draft "${d.title}"? This can't be undone.`)) onDelete(d);
  };

  return (
    <section className="card drafts-table-card">
      <h2 className="mb-4">Drafts</h2>
      <div className="relative mb-4 max-w-sm">
        <LuSearch
          size={16}
          className="absolute left-3 top-1/2 -translate-y-1/2 text-muted"
          aria-hidden
        />
        <input
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
          placeholder="Search by title or draft ID"
          aria-label="Search drafts by title or draft ID"
          className="draft-search w-full rounded-lg border border-line bg-table py-2 pl-9 pr-3 text-content focus:outline-none focus:ring-2 focus:ring-accent"
        />
      </div>

      <div className="overflow-x-auto">
        <table className="drafts-table w-full min-w-[560px] text-left">
          <thead className="text-muted">
            <tr>
              {['Draft ID', 'Request', 'Last Updated', 'Items', 'Actions'].map((h) => (
                <th key={h} className="py-3 font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="text-content">
            {rows.map((d) => (
              <tr key={d.id} className="border-t border-line">
                <td className="py-3">{d.id}</td>
                <td>{d.title}</td>
                <td>
                  {new Date(d.lastUpdated).toLocaleDateString('en-GB', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  })}
                </td>
                <td>{d.itemCount}</td>
                <td>
                  <div className="flex gap-3">
                    <button
                      aria-label={`Edit ${d.title}`}
                      onClick={() => onEdit(d)}
                      className="text-emerald-700 hover:text-emerald-600 dark:text-emerald-400 dark:hover:text-emerald-300"
                    >
                      <LuPencil size={16} />
                    </button>
                    <button
                      aria-label={`Delete ${d.title}`}
                      onClick={() => confirmDelete(d)}
                      className="text-rose-700 hover:text-rose-600 dark:text-rose-400 dark:hover:text-rose-300"
                    >
                      <LuTrash2 size={16} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={5} className="py-8 text-center text-muted">
                  No drafts match your search.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="mt-4 flex items-center justify-between text-muted">
        <span>
          Showing {rows.length} of {filtered.length} drafts
        </span>
        <div className="flex items-center gap-2">
          <button
            disabled={currentPage === 1}
            onClick={() => setPage(currentPage - 1)}
            className="rounded-md px-3 py-1 text-content hover:bg-table disabled:opacity-40"
          >
            Previous
          </button>
          <span className="rounded-md bg-accent px-3 py-1 text-white">{currentPage}</span>
          <button
            disabled={currentPage === pages}
            onClick={() => setPage(currentPage + 1)}
            className="rounded-md px-3 py-1 text-content hover:bg-table disabled:opacity-40"
          >
            Next
          </button>
        </div>
      </div>
    </section>
  );
}
