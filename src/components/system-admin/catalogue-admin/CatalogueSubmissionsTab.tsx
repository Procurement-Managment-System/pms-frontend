import { useState } from 'react';
import {
  LuCircleCheck,
  LuClock,
  LuDownload,
  LuEye,
  LuFileSpreadsheet,
  LuPencil,
  LuRotateCcw,
  LuX,
} from 'react-icons/lu';
import {
  Badge,
  Button,
  Drawer,
  FilterPills,
  ListTable,
  SearchInput,
  Select,
  TableToolbar,
  type BadgeTone,
  type DataTableColumn,
} from '../../../design-system/index.ts';
import { formatDate, formatRelative } from '../../../lib/format/index.ts';
import { catalogueCategories } from '../../../utils/catalogueCategories.ts';
import { CatalogueGroupedRows } from '../CatalogueGroupedRows.tsx';
import { submissionSize, type CatalogueSubmission } from './types.ts';

const ALL = 'all';
const STATUS: Record<string, { label: string; tone: BadgeTone; icon: typeof LuClock }> = {
  Pending: { label: 'Awaiting Finance', tone: 'warning', icon: LuClock },
  Returned: { label: 'Returned', tone: 'danger', icon: LuRotateCcw },
  Approved: { label: 'Approved', tone: 'success', icon: LuCircleCheck },
  Rejected: { label: 'Rejected', tone: 'neutral', icon: LuX },
};
const statusOf = (status: string) =>
  STATUS[status] ?? { label: status, tone: 'neutral' as BadgeTone, icon: LuClock };

/** Catalogue submissions sent to Finance, with their review outcome and next action. */
export function CatalogueSubmissionsTab({
  submissions,
  loading,
  busy,
  onCorrect,
  onDownload,
}: {
  submissions: CatalogueSubmission[];
  loading: boolean;
  busy: boolean;
  onCorrect: (submission: CatalogueSubmission) => void;
  onDownload: (submission: CatalogueSubmission) => void;
}) {
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState(ALL);
  const [sort, setSort] = useState('newest');
  const [viewing, setViewing] = useState<CatalogueSubmission>();
  const term = query.trim().toLocaleLowerCase();
  const rows = submissions
    .filter((submission) => scope === ALL || submission.status === scope)
    .filter((submission) =>
      `${submission.id} ${submission.source_name} ${submission.submitted_by} ${submission.rows
        .map((row) => `${row.name} ${catalogueCategories(row).join(' ')}`)
        .join(' ')}`
        .toLocaleLowerCase()
        .includes(term),
    )
    .sort((a, b) => (sort === 'oldest' ? a.id - b.id : b.id - a.id));

  const columns: DataTableColumn<CatalogueSubmission>[] = [
    {
      key: 'ref',
      header: 'Ref',
      className: 'whitespace-nowrap',
      cell: (submission) => <span className="catalogue-admin-code">#{submission.id}</span>,
    },
    {
      key: 'source',
      header: 'Source',
      cell: (submission) => {
        const Icon = submission.has_file ? LuFileSpreadsheet : LuPencil;
        return (
          <div className="catalogue-admin-source">
            <span className="catalogue-admin-tile">
              <Icon size={16} aria-hidden="true" />
            </span>
            <div className="catalogue-admin-name">
              <strong>{submission.source_name}</strong>
              <span>
                {submissionSize(submission.rows)}
                {submission.revision_of ? ` · corrects #${submission.revision_of}` : ''}
              </span>
            </div>
          </div>
        );
      },
    },
    {
      key: 'by',
      header: 'Submitted by',
      hideBelow: 'xl',
      cell: (submission) => submission.submitted_by,
    },
    {
      key: 'date',
      header: 'Submitted',
      hideBelow: 'lg',
      className: 'whitespace-nowrap',
      cell: (submission) => formatDate(submission.created_at),
    },
    {
      key: 'status',
      header: 'Status',
      cell: (submission) => {
        const status = statusOf(submission.status);
        const Icon = status.icon;
        return (
          <div className="catalogue-admin-status">
            <Badge tone={status.tone} icon={<Icon size={12} />}>
              {status.label}
            </Badge>
            {submission.status === 'Pending' && submission.created_at && (
              <span>Waiting since {formatRelative(submission.created_at)}</span>
            )}
            {submission.status === 'Returned' && <span>Needs your correction</span>}
          </div>
        );
      },
    },
    {
      key: 'review',
      header: 'Finance review',
      hideBelow: 'md',
      cell: (submission) =>
        submission.reviewed_by ? (
          <div className="catalogue-admin-note">
            <strong>{submission.reviewed_by}</strong>
            <span>{submission.review_note || 'No note'}</span>
          </div>
        ) : (
          <span className="text-muted">Not reviewed yet</span>
        ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'end',
      cell: (submission) => (
        <div className="catalogue-admin-actions">
          {submission.has_file && (
            <Button
              variant="ghost"
              size="sm"
              className="catalogue-admin-icon-button"
              aria-label={`Download the document for submission ${submission.id}`}
              title="Download submitted document"
              onClick={() => onDownload(submission)}
            >
              <LuDownload size={15} aria-hidden="true" />
            </Button>
          )}
          {submission.status === 'Returned' ? (
            <Button
              size="sm"
              disabled={busy}
              iconStart={<LuPencil size={14} />}
              onClick={() => onCorrect(submission)}
            >
              Correct and resend
            </Button>
          ) : (
            <Button
              variant="outline"
              size="sm"
              iconStart={<LuEye size={14} />}
              aria-label={`View submission ${submission.id}`}
              onClick={() => setViewing(submission)}
            >
              View
            </Button>
          )}
        </div>
      ),
    },
  ];

  const count = (status: string) => submissions.filter((item) => item.status === status).length;
  return (
    <>
      <ListTable
        label="Catalogue submissions"
        title="Submissions"
        countLabel={`${rows.length} ${rows.length === 1 ? 'submission' : 'submissions'}`}
        toolbar={
          <>
            <TableToolbar
              search={
                <SearchInput
                  value={query}
                  onValueChange={setQuery}
                  placeholder="Find a submission, file or item"
                  aria-label="Find a catalogue submission"
                />
              }
              filters={
                <Select
                  aria-label="Sort submissions"
                  value={sort}
                  onChange={(event) => setSort(event.target.value)}
                >
                  <option value="newest">Newest first</option>
                  <option value="oldest">Oldest first</option>
                </Select>
              }
            />
            <FilterPills
              className="catalogue-admin-pills"
              label="Filter submissions by status"
              value={scope}
              onValueChange={setScope}
              options={[
                { value: ALL, label: 'All', count: submissions.length },
                ...Object.entries(STATUS).map(([value, { label }]) => ({
                  value,
                  label,
                  count: count(value),
                })),
              ]}
            />
          </>
        }
        columns={columns}
        rows={rows}
        rowKey={(submission) => submission.id}
        pageSize={20}
        pageResetKey={JSON.stringify([query, scope, sort])}
        loading={loading && !submissions.length}
        empty={{
          title: submissions.length ? 'No submissions match' : 'No catalogue submissions yet',
        }}
      />
      <Drawer
        open={Boolean(viewing)}
        onClose={() => setViewing(undefined)}
        size="lg"
        title={viewing ? `Submission #${viewing.id}` : ''}
        description={
          viewing
            ? `${viewing.source_name} · ${statusOf(viewing.status).label} · ${submissionSize(viewing.rows)}`
            : undefined
        }
      >
        {viewing && (
          <div className="catalogue-admin-drawer-body">
            {viewing.reviewed_by && (
              <p className="catalogue-admin-note">
                <strong>Reviewed by {viewing.reviewed_by}</strong>
                {viewing.review_note && <span>{viewing.review_note}</span>}
              </p>
            )}
            <CatalogueGroupedRows rows={viewing.rows} />
          </div>
        )}
      </Drawer>
    </>
  );
}
