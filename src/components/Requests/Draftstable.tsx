import { useMemo, useState } from 'react';
import { LuPencil, LuRefreshCw, LuSend, LuTrash2 } from 'react-icons/lu';
import type { RequisitionRecord } from '../../api/requisitions/requisitions.ts';
import { Button, SearchInput } from '../../design-system/ui/index.ts';
import { formatDate } from '../../lib/format/index.ts';
import { DashboardPanel } from '../dashboard/index.ts';
import { DataTable } from '../data/index.ts';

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

const draftCode = (draft: RequisitionRecord) => `DRAFT-${String(draft.id).padStart(4, '0')}`;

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
      [draft.title, draft.request_type, draftCode(draft)]
        .join(' ')
        .toLocaleLowerCase()
        .includes(term),
    );
  }, [drafts, search]);

  return (
    <DashboardPanel
      title="Saved Drafts"
      action={
        <div className="flex items-center gap-2">
          <div className="w-48">
            <SearchInput
              value={search}
              onValueChange={setSearch}
              placeholder="Search drafts"
              aria-label="Search drafts"
            />
          </div>
          <Button
            variant="outline"
            size="sm"
            iconStart={<LuRefreshCw aria-hidden="true" />}
            onClick={onRefresh}
            disabled={loading}
          >
            Refresh
          </Button>
        </div>
      }
    >
      <DataTable
        label="Saved drafts"
        framed={false}
        minWidthClass="min-w-180"
        loading={loading}
        error={error || null}
        onRetry={onRefresh}
        rows={visibleDrafts}
        rowKey={(draft) => draft.id}
        empty={{ title: search ? 'No drafts match your search.' : 'No saved drafts yet.' }}
        columns={[
          {
            key: 'draft',
            header: 'Draft',
            cell: (draft) => (
              <>
                <div className="font-medium text-content">{draft.title || draftCode(draft)}</div>
                <small className="text-muted">{draftCode(draft)}</small>
              </>
            ),
          },
          { key: 'type', header: 'Type', cell: (draft) => draft.request_type || '—' },
          {
            key: 'created',
            header: 'Created',
            className: 'whitespace-nowrap',
            cell: (draft) => formatDate(draft.created_at),
          },
          {
            key: 'updated',
            header: 'Last updated',
            className: 'whitespace-nowrap',
            cell: (draft) => formatDate(draft.updated_at),
          },
          {
            key: 'items',
            header: 'Items',
            align: 'end',
            cell: (draft) => draft.items?.length ?? 0,
          },
          {
            key: 'actions',
            header: 'Actions',
            align: 'end',
            cell: (draft) => {
              const busy = submittingId === draft.id || deletingId === draft.id;
              return (
                <div className="flex justify-end gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    iconStart={<LuPencil aria-hidden="true" />}
                    onClick={() => onEdit(draft.id)}
                    aria-label={`Edit draft ${draft.id}`}
                  >
                    Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    iconStart={<LuSend aria-hidden="true" />}
                    onClick={() => onSubmit(draft)}
                    disabled={busy}
                    aria-label={`Submit draft ${draft.id}`}
                  >
                    {submittingId === draft.id ? 'Submitting…' : 'Submit'}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    iconStart={<LuTrash2 aria-hidden="true" />}
                    onClick={() => onDelete(draft)}
                    disabled={busy}
                    aria-label={`Delete draft ${draft.id}`}
                  >
                    {deletingId === draft.id ? 'Deleting…' : 'Delete'}
                  </Button>
                </div>
              );
            },
          },
        ]}
      />
    </DashboardPanel>
  );
}
