import { Badge } from '../../design-system/ui/index.ts';
import { DataTable, type DataTableColumn } from '../data/index.ts';
import { formatDateTime } from '../../lib/format/index.ts';

/** One recorded approval decision on a request. */
export interface DecisionHistoryRow {
  key: string;
  requestId: number;
  requestTitle: string;
  stage: string | null;
  decision: string;
  reviewer: string | null;
  comment: string;
  at: string | null;
  /** Taken at a Board/Committee stage. */
  board: boolean;
}

const requestCode = (id: number) => `REQ-${String(id).padStart(4, '0')}`;

function decisionTone(decision: string) {
  const value = decision.toLowerCase();
  if (value.startsWith('approv')) return 'success' as const;
  if (value.startsWith('reject')) return 'danger' as const;
  if (value.startsWith('return')) return 'warning' as const;
  return 'neutral' as const;
}

/** Approval decisions with their stage, reviewer and comment; Board decisions are marked. */
export function DecisionHistoryTable({
  label,
  rows,
  loading,
  error,
  onRetry,
  showRequest = true,
  onOpenRequest,
  emptyTitle = 'No decisions recorded yet',
  emptyDescription,
}: {
  label: string;
  rows: DecisionHistoryRow[];
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  showRequest?: boolean;
  onOpenRequest?: (requestId: number) => void;
  emptyTitle?: string;
  emptyDescription?: string;
}) {
  const columns: DataTableColumn<DecisionHistoryRow>[] = [
    ...(showRequest
      ? [
          {
            key: 'request',
            header: 'Request',
            cell: (row: DecisionHistoryRow) => (
              <span className="grid min-w-0">
                {onOpenRequest ? (
                  <button
                    type="button"
                    className="w-fit font-semibold text-accent hover:underline"
                    onClick={() => onOpenRequest(row.requestId)}
                  >
                    {requestCode(row.requestId)}
                  </button>
                ) : (
                  <strong>{requestCode(row.requestId)}</strong>
                )}
                <span className="truncate text-xs text-muted">
                  {row.requestTitle || 'Untitled request'}
                </span>
              </span>
            ),
          },
        ]
      : []),
    {
      key: 'stage',
      header: 'Stage',
      cell: (row) => (
        <span className="inline-flex flex-wrap items-center gap-2">
          {row.stage || 'Stage not recorded'}
          {row.board && <Badge tone="brand">Board</Badge>}
        </span>
      ),
    },
    {
      key: 'decision',
      header: 'Decision',
      cell: (row) => <Badge tone={decisionTone(row.decision)}>{row.decision}</Badge>,
    },
    { key: 'reviewer', header: 'Decided by', cell: (row) => row.reviewer || '—', hideBelow: 'md' },
    {
      key: 'comment',
      header: 'Comment / reason',
      cell: (row) => <span className="whitespace-pre-wrap break-words">{row.comment || '—'}</span>,
    },
    {
      key: 'at',
      header: 'Date',
      cell: (row) => formatDateTime(row.at),
      className: 'whitespace-nowrap',
      hideBelow: 'lg',
    },
  ];
  return (
    <DataTable
      label={label}
      columns={columns}
      rows={rows}
      rowKey={(row) => row.key}
      loading={loading}
      error={error}
      onRetry={onRetry}
      empty={{ title: emptyTitle, description: emptyDescription }}
    />
  );
}
