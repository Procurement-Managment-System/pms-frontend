import { useMemo, useState } from 'react';
import { LuPencil, LuRefreshCw, LuSearch, LuTrash2 } from 'react-icons/lu';
import type { RequisitionRecord } from '../../features/requisitions/api/requisitions';

const PAGE_SIZE = 5;

interface Props {
  drafts: RequisitionRecord[];
  loading: boolean;
  deletingId: number | null;
  onRefresh: () => void;
  onEdit: (draftId: number) => void;
  onDelete: (draft: RequisitionRecord) => void;
}

export default function DraftsTable({
  drafts,
  loading,
  deletingId,
  onRefresh,
  onEdit,
  onDelete,
}: Props) {
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);

  const filtered = useMemo(
    () =>
      drafts.filter((draft) =>
        `${draft.title} ${draft.id} ${draft.requester_name} ${draft.department_name}`
          .toLowerCase()
          .includes(q.toLowerCase()),
      ),
    [drafts, q],
  );
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pages);
  const rows = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const confirmDelete = (draft: RequisitionRecord) => {
    const title = draft.title || `REQ-${draft.id}`;
    if (window.confirm(`Delete draft "${title}"? This can't be undone.`)) onDelete(draft);
  };

  return (
    <section className="card drafts-table-card">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="m-0">Drafts</h2>
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          aria-label="Refresh drafts"
          className="inline-flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-content hover:bg-table disabled:cursor-wait disabled:opacity-50"
        >
          <LuRefreshCw size={15} className={loading ? 'animate-spin' : ''} aria-hidden />
          Refresh
        </button>
      </div>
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
        <table className="drafts-table w-full min-w-[850px] text-left">
          <thead className="text-muted">
            <tr>
              {[
                'Request ID',
                'Request',
                'Requester',
                'Department',
                'Last saved',
                'Items',
                'Status',
                'Actions',
              ].map((h) => (
                <th key={h} className="py-3 font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="text-content">
            {rows.map((d) => (
              <tr key={d.id} className="border-t border-line">
                <td className="py-3">REQ-{d.id}</td>
                <td>{d.title || 'Untitled draft'}</td>
                <td>{d.requester_name || `User ${d.requester}`}</td>
                <td>{d.department_name || 'Not selected'}</td>
                <td>
                  {new Date(d.updated_at).toLocaleDateString('en-GB', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  })}
                </td>
                <td>{d.items.length}</td>
                <td>{d.status_display || 'Draft'}</td>
                <td>
                  <div className="flex gap-3">
                    <button
                      aria-label={`Edit ${d.title}`}
                      disabled={deletingId === d.id}
                      onClick={() => onEdit(d.id)}
                      className="text-emerald-700 hover:text-emerald-600 dark:text-emerald-400 dark:hover:text-emerald-300"
                    >
                      <LuPencil size={16} />
                    </button>
                    <button
                      aria-label={`Delete ${d.title}`}
                      onClick={() => confirmDelete(d)}
                      disabled={deletingId === d.id}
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
                <td colSpan={8} className="py-8 text-center text-muted">
                  {loading
                    ? 'Loading saved drafts…'
                    : q
                      ? 'No drafts match your search.'
                      : 'No saved drafts yet. Save a requisition as a draft to find it here.'}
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
