import { useState } from 'react';
import { LuChevronRight } from 'react-icons/lu';
import { auditRequestsApi } from '../../api/audit/workspace.ts';
import type { RequisitionRecord } from '../../api/requisitions/requisitions.ts';
import { Badge, SearchInput, Select, TableToolbar } from '../../design-system/index.ts';
import { formatAmount } from '../../lib/format/index.ts';
import { requestCode } from '../../utils/recordCodes.ts';
import { AuditorFrame, ServerListTable } from './auditorShared.tsx';
import { formatCount, statusTone, useAuditResource } from './auditorHelpers.ts';

const PAGE_SIZE = 10;
const STATUSES = [
  { value: 'SUBMITTED', label: 'Pending approval' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'DELIVERED', label: 'Delivered' },
  { value: 'RECEIVED', label: 'Received' },
  { value: 'VERIFIED', label: 'Verified' },
  { value: 'DISPUTED', label: 'Disputed' },
];

/** Every request the auditor can see; search finds a request by any of its numbers. */
export function RequestsPage({ onOpenRequest }: { onOpenRequest: (id: number) => void }) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const filters = { search: search.trim(), status };
  const requests = useAuditResource(
    (signal) => auditRequestsApi.list({ ...filters, page, page_size: PAGE_SIZE }, signal),
    [JSON.stringify(filters), page],
    'requests',
  );
  const count = requests.data?.count ?? 0;

  return (
    <AuditorFrame
      title="Requests"
      description="Every request, with its RFQ, quotes, PO, delivery, invoice and payment."
    >
      <ServerListTable<RequisitionRecord>
        title="Requests"
        countLabel={`${formatCount(count)} ${count === 1 ? 'request' : 'requests'}`}
        label="Requests"
        rows={requests.data?.results ?? []}
        rowKey={(row) => row.id}
        loading={requests.loading}
        error={requests.error}
        onRetry={requests.reload}
        page={page}
        pageSize={PAGE_SIZE}
        count={count}
        onPageChange={setPage}
        minWidthClass="min-w-[720px]"
        empty={{ title: search.trim() ? 'No request matches this search.' : 'No requests yet.' }}
        activeRow={{ activeKey: undefined, onActivate: (row) => onOpenRequest(row.id) }}
        toolbar={
          <TableToolbar
            search={
              <SearchInput
                value={search}
                onValueChange={(value) => {
                  setSearch(value);
                  setPage(1);
                }}
                placeholder="Search REQ, RFQ, quote, PO, GRN, invoice or payment number"
                aria-label="Search requests"
              />
            }
            filters={
              <Select
                value={status}
                onChange={(event) => {
                  setStatus(event.target.value);
                  setPage(1);
                }}
                aria-label="Status"
                options={[{ value: '', label: 'All statuses' }, ...STATUSES]}
              />
            }
          />
        }
        columns={[
          {
            key: 'reference',
            header: 'Request',
            cell: (row) => <strong>{requestCode(row.id)}</strong>,
          },
          { key: 'title', header: 'Title', cell: (row) => row.title || '—' },
          { key: 'department', header: 'Department', cell: (row) => row.department_name || '—' },
          {
            key: 'total',
            header: 'Total (UGX)',
            align: 'end',
            cell: (row) => formatAmount(row.estimated_total ?? null),
            className: 'tabular-nums',
          },
          {
            key: 'status',
            header: 'Status',
            cell: (row) => (
              <Badge tone={statusTone(row.status)}>{row.status_display || row.status}</Badge>
            ),
          },
          {
            key: 'open',
            header: <span className="sr-only">Open</span>,
            align: 'end',
            cell: () => <LuChevronRight className="text-muted" aria-hidden="true" />,
          },
        ]}
      />
    </AuditorFrame>
  );
}
