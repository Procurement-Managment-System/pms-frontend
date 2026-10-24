import { useMemo, useState } from 'react';
import { LuPencil, LuRefreshCw, LuSearch, LuSend, LuTrash2 } from 'react-icons/lu';
import type { RequisitionRecord } from '../../api/requisitions/requisitions.ts';

interface DraftsTableProps {
  drafts: RequisitionRecord[];
  loading: boolean;
  error: string;
  deletingId: number | null;
  submittingId: number | null;
  onRefresh: () => void;
  onEdit: (draftId: number) => void;
  onDelete: (draft: RequisitionRecord) => void;
  onSubmit: (draft: RequisitionRecord) => void;
}

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? '—'
    : new Intl.DateTimeFormat('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }).format(date);
}

export default function DraftsTable({
  drafts,
  loading,
  error,
  deletingId,
  submittingId,
  onRefresh,
  onEdit,
  onDelete,
  onSubmit,
}: DraftsTableProps) {
  const [search, setSearch] = useState('');
  const visibleDrafts = useMemo(() => {
    const term = search.trim().toLocaleLowerCase();
    if (!term) return drafts;
    return drafts.filter((draft) =>
      [draft.title, draft.requisition_name, `DRAFT-${String(draft.id).padStart(4, '0')}`]
        .join(' ')
        .toLocaleLowerCase()
        .includes(term),
    );
  }, [drafts, search]);

  return (
    <section className="card drafts-table-card" aria-labelledby="drafts-table-title">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 id="drafts-table-title">Saved Drafts</h2>
        <div className="flex items-center gap-2">
          <label className="relative">
            <LuSearch
              size={14}
              aria-hidden="true"
              className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-muted"
            />
            <span className="sr-only">Search drafts</span>
            <input
              className="draft-search rounded border border-line bg-surface py-2 pl-7 pr-2 text-content"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search drafts"
            />
          </label>
          <button
            type="button"
            className="secondary-button inline-flex items-center gap-1"
            onClick={onRefresh}
            disabled={loading}
          >
            <LuRefreshCw size={13} aria-hidden="true" />
            Refresh
          </button>
        </div>
      </div>

      <div className="overflow-x-auto ">
         {error && (
    <p role="alert" className="p-4 text-center text-red-400">
      {error}
    </p>
  )}
        <table className="drafts-table w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-line text-muted">
              <th scope="col">Draft</th>
              <th scope="col">Requisition</th>
              <th scope="col">Created</th>
              <th scope="col">Last updated</th>
              <th scope="col">Items</th>
              <th scope="col" className="text-right">
                Actions
              </th>
            </tr>
          </thead>
          <tbody>
            {visibleDrafts.map((draft) => (
              <tr key={draft.id} className="border-b border-line">
                <td>
                  <div className="font-medium text-content">
                    {draft.title || `DRAFT-${String(draft.id).padStart(4, '0')}`}
                  </div>
                  <small className="text-muted">DRAFT-{String(draft.id).padStart(4, '0')}</small>
                </td>
                <td>{draft.requisition_name || '—'}</td>
                <td>{formatDate(draft.created_at)}</td>
                <td>{formatDate(draft.updated_at)}</td>
                <td>{draft.items?.length ?? 0}</td>
                <td>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      className="secondary-button inline-flex items-center gap-1"
                      onClick={() => onEdit(draft.id)}
                      aria-label={`Edit draft ${draft.id}`}
                    >
                      <LuPencil size={13} aria-hidden="true" />
                      Edit
                    </button>
                    <button
                      type="button"
                      className="secondary-button inline-flex items-center gap-1"
                      onClick={() => onSubmit(draft)}
                      disabled={submittingId === draft.id || deletingId === draft.id}
                      aria-label={`Submit draft ${draft.id}`}
                    >
                      <LuSend size={13} aria-hidden="true" />
                      {submittingId === draft.id ? 'Submitting…' : 'Submit'}
                    </button>
                    <button
                      type="button"
                      className="secondary-button inline-flex items-center gap-1"
                      onClick={() => onDelete(draft)}
                      disabled={deletingId === draft.id || submittingId === draft.id}
                      aria-label={`Delete draft ${draft.id}`}
                    >
                      <LuTrash2 size={13} aria-hidden="true" />
                      {deletingId === draft.id ? 'Deleting…' : 'Delete'}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {loading && <p className="p-4 text-center text-muted">Loading drafts…</p>}
        {!loading && !error && visibleDrafts.length === 0 && (
          <p className="p-4 text-center text-muted">
            {search ? 'No drafts match your search.' : 'No saved drafts yet.'}
          </p>
        )}
      </div>
    </section>
  );
}
