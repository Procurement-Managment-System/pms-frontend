import { useMemo, useState } from 'react';
import { LuPencil, LuRefreshCw, LuSend, LuTrash2, LuTriangleAlert } from 'react-icons/lu';
import type { RequisitionRecord } from '../../api/requisitions/requisitions.ts';
import {
  Badge,
  Button,
  IconButton,
  ListTable,
  SearchInput,
  Select,
  TableToolbar,
} from '../../design-system/index.ts';
import { formatDate } from '../../lib/format/index.ts';

interface DraftsTableProps {
  drafts: RequisitionRecord[];
  loading: boolean;
  error: string;
  deletingId: number | null;
  onRefresh: () => void;
  onEdit: (draftId: number) => void;
  onDelete?: (draft: RequisitionRecord) => void;
  onSubmit: (draft: RequisitionRecord) => void;
}

const draftCode = (draft: RequisitionRecord) => `DRAFT-${String(draft.id).padStart(4, '0')}`;

export default function DraftsTable({
  drafts,
  loading,
  error,
  deletingId,
  onRefresh,
  onEdit,
  onDelete,
  onSubmit,
}: DraftsTableProps) {
  const [search, setSearch] = useState('');
  const [urgency, setUrgency] = useState('all');
  const visibleDrafts = useMemo(() => {
    const term = search.trim().toLocaleLowerCase();
    return drafts.filter(
      (draft) =>
        (urgency === 'all' || draft.is_emergency === (urgency === 'emergency')) &&
        [draft.title, draft.request_type, draft.request_type_display, draftCode(draft)]
          .join(' ')
          .toLocaleLowerCase()
          .includes(term),
    );
  }, [drafts, search, urgency]);

  return (
    <ListTable
      title="Saved drafts"
      countLabel={`${visibleDrafts.length} ${visibleDrafts.length === 1 ? 'draft' : 'drafts'}`}
      pageSize={20}
      pageResetKey={JSON.stringify([search, urgency])}
      toolbar={
        <TableToolbar
          search={
            <SearchInput
              value={search}
              onValueChange={setSearch}
              placeholder="Search drafts…"
              aria-label="Search drafts"
            />
          }
          filters={
            <>
              <Select
                value={urgency}
                onChange={(event) => setUrgency(event.target.value)}
                aria-label="Filter by urgency"
              >
                <option value="all">All urgency</option>
                <option value="normal">Normal</option>
                <option value="emergency">Emergency</option>
              </Select>
              <IconButton
                variant="outline"
                size="sm"
                icon={<LuRefreshCw />}
                aria-label="Refresh drafts"
                title="Refresh drafts"
                onClick={onRefresh}
                disabled={loading}
              />
            </>
          }
        />
      }
      label="Saved drafts"
      minWidthClass="min-w-240"
      loading={loading}
      error={error || null}
      onRetry={onRefresh}
      rows={visibleDrafts}
      rowKey={(draft) => draft.id}
      empty={{
        title:
          search || urgency !== 'all' ? 'No drafts match these filters.' : 'No saved drafts yet.',
      }}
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
        {
          key: 'type',
          header: 'Type',
          cell: (draft) => draft.request_type_display || draft.request_type || '—',
        },
        {
          key: 'urgency',
          header: 'Urgency',
          cell: (draft) => (
            <Badge
              tone={draft.is_emergency ? 'danger' : 'neutral'}
              icon={draft.is_emergency ? <LuTriangleAlert /> : undefined}
            >
              {draft.is_emergency ? 'Emergency' : 'Normal'}
            </Badge>
          ),
        },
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
            const busy = deletingId === draft.id;
            return (
              <div className="list-table-actions">
                <Button
                  size="sm"
                  variant="outline"
                  iconStart={<LuPencil aria-hidden="true" />}
                  onClick={() => onEdit(draft.id)}
                  disabled={busy}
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
                  title="Review and submit draft"
                >
                  Submit
                </Button>
                {onDelete && (
                  <IconButton
                    size="sm"
                    variant="outline"
                    icon={<LuTrash2 />}
                    onClick={() => onDelete(draft)}
                    disabled={busy}
                    aria-label={`Delete draft ${draft.id}`}
                    title="Delete draft"
                    loading={deletingId === draft.id}
                  />
                )}
              </div>
            );
          },
        },
      ]}
    />
  );
}
