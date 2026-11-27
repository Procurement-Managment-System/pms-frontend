import { useState } from 'react';
import { LuArrowUpRight, LuDownload, LuFlag } from 'react-icons/lu';
import {
  auditorApi,
  recordTypeLabel,
  type AuditRecordFilters,
  type AuditRecordSummary,
  type AuditRecordType,
} from '../../api/audit/auditor.ts';
import { downloadCsv } from '../../api/reports/tabularExport.ts';
import {
  Badge,
  Button,
  DatePicker,
  Dialog,
  SearchInput,
  Select,
  TableToolbar,
} from '../../design-system/index.ts';
import { SupplierRegistrationWorkspace } from '../../components/procurement/SupplierRegistrationWorkspace.tsx';
import { formatAmount, formatDate } from '../../lib/format/index.ts';
import { AuditTabs, AuditorFrame, ServerListTable } from './auditorShared.tsx';
import { financialYearRange, statusTone, useAuditResource, formatCount } from './auditorHelpers.ts';

const PAGE_SIZE = 10;
const TABS: { value: AuditRecordType | ''; label: string }[] = [
  { value: '', label: 'All records' },
  { value: 'requisition', label: 'Requisitions' },
  { value: 'rfq', label: 'RFQs & quotations' },
  { value: 'contract', label: 'Contracts' },
  { value: 'purchase_order', label: 'Purchase orders' },
  { value: 'goods_receipt', label: 'Goods received' },
];

export function ProcurementRecordsPage({
  onOpenRecord,
}: {
  onOpenRecord: (record: Pick<AuditRecordSummary, 'type' | 'id'>) => void;
}) {
  const defaults = financialYearRange();
  const [showInvitations, setShowInvitations] = useState(false);
  const [type, setType] = useState<AuditRecordType | ''>('');
  const [search, setSearch] = useState('');
  const [school, setSchool] = useState('');
  const [status, setStatus] = useState('');
  const [dateFrom, setDateFrom] = useState(defaults.date_from);
  const [dateTo, setDateTo] = useState(defaults.date_to);
  const [flagged, setFlagged] = useState(false);
  const [page, setPage] = useState(1);
  const filters: AuditRecordFilters = {
    type,
    search: search.trim(),
    school,
    status,
    date_from: dateFrom,
    date_to: dateTo,
    flagged,
    page,
    page_size: PAGE_SIZE,
  };
  const records = useAuditResource(
    (signal) => auditorApi.records(filters, signal),
    [JSON.stringify(filters)],
    'procurement records',
  );
  const [exporting, setExporting] = useState(false);
  const change =
    <T,>(setter: (value: T) => void) =>
    (value: T) => {
      setter(value);
      setPage(1);
    };
  const counts = records.data?.type_counts ?? {};
  const count = records.data?.count ?? 0;

  const exportList = async () => {
    setExporting(true);
    try {
      const rows: AuditRecordSummary[] = [];
      for (let next = 1; next <= 50; next += 1) {
        const result = await auditorApi.records({ ...filters, page: next, page_size: 100 });
        rows.push(...result.results);
        if (!result.next) break;
      }
      downloadCsv(
        'procurement-records',
        [
          'Reference',
          'Record',
          'Type',
          'School',
          'Department',
          'Value (UGX)',
          'Last activity',
          'Status',
          'Documents',
          'Open exceptions',
        ],
        rows.map((row) => [
          row.reference,
          row.title,
          recordTypeLabel(row.type),
          row.school,
          row.department,
          row.value,
          row.last_activity_at,
          row.status_label,
          row.documents_attached,
          row.open_exceptions,
        ]),
      );
    } finally {
      setExporting(false);
    }
  };

  return (
    <AuditorFrame
      title="Procurement records"
      description="Examine transactions and their documentation. Records cannot be edited from this workspace."
      actions={
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setShowInvitations(true)}>View supplier invitations</Button>
          <Button
            variant="outline"
            iconStart={<LuDownload aria-hidden="true" />}
            onClick={() => void exportList()}
            loading={exporting}
            disabled={!count}
          >
            Export list
          </Button>
        </div>
      }
    >
      {showInvitations && (
        <Dialog open title="Supplier invitations" onClose={() => setShowInvitations(false)}>
          <SupplierRegistrationWorkspace onSaved={() => {}} />
        </Dialog>
      )}
      <AuditTabs
        label="Record types"
        value={type}
        onChange={change(setType)}
        items={TABS.map((tab) => ({
          ...tab,
          count: counts[tab.value || 'all'] ?? null,
        }))}
      />
      <ServerListTable<AuditRecordSummary>
        title="Records"
        countLabel={`${formatCount(count)} ${count === 1 ? 'record' : 'records'}`}
        label="Procurement records"
        rows={records.data?.results ?? []}
        rowKey={(row) => `${row.type}-${row.id}`}
        loading={records.loading}
        error={records.error}
        onRetry={records.reload}
        page={page}
        pageSize={PAGE_SIZE}
        count={count}
        onPageChange={setPage}
        minWidthClass="min-w-[1040px]"
        empty={{ title: 'No records match these filters.' }}
        activeRow={{ activeKey: null, onActivate: onOpenRecord }}
        toolbar={
          <TableToolbar
            search={
              <SearchInput
                value={search}
                onValueChange={change(setSearch)}
                placeholder="Search by reference, item, supplier or requester…"
                aria-label="Search records"
              />
            }
            filters={
              <>
                <Select
                  value={school}
                  onChange={(event) => change(setSchool)(event.target.value)}
                  aria-label="School"
                  options={[
                    { value: '', label: 'All schools' },
                    ...(records.data?.schools ?? []).map((name) => ({ value: name, label: name })),
                  ]}
                />
                <Select
                  value={status}
                  onChange={(event) => change(setStatus)(event.target.value)}
                  aria-label="Status"
                  options={[
                    { value: '', label: 'All statuses' },
                    ...(records.data?.statuses ?? []),
                  ]}
                />
                <div>
                  <DatePicker
                    value={dateFrom}
                    max={dateTo}
                    onChange={(event) => change(setDateFrom)(event.target.value)}
                    aria-label="From date"
                  />
                </div>
                <div>
                  <DatePicker
                    value={dateTo}
                    min={dateFrom}
                    onChange={(event) => change(setDateTo)(event.target.value)}
                    aria-label="To date"
                  />
                </div>
                <Button
                  variant="outline"
                  aria-pressed={flagged}
                  iconStart={<LuFlag aria-hidden="true" />}
                  onClick={() => change(setFlagged)(!flagged)}
                >
                  {flagged ? 'Flagged only' : 'Flagged: any'}
                </Button>
              </>
            }
          />
        }
        columns={[
          {
            key: 'reference',
            header: 'Reference',
            cell: (row) => <strong>{row.reference}</strong>,
            className: 'whitespace-nowrap',
          },
          {
            key: 'record',
            header: 'Record',
            cell: (row) => (
              <>
                <strong>{row.title}</strong>
                <span className="auditor-sub">{recordTypeLabel(row.type)}</span>
              </>
            ),
          },
          {
            key: 'school',
            header: 'School / department',
            cell: (row) => (
              <>
                {row.school ?? '—'}
                {row.department && <span className="auditor-sub">{row.department}</span>}
              </>
            ),
            hideBelow: 'lg',
          },
          {
            key: 'value',
            header: 'Value (UGX)',
            align: 'end',
            cell: (row) => formatAmount(row.value),
            className: 'whitespace-nowrap tabular-nums',
          },
          {
            key: 'date',
            header: 'Last activity',
            cell: (row) => formatDate(row.last_activity_at),
            className: 'whitespace-nowrap',
          },
          {
            key: 'status',
            header: 'Status',
            cell: (row) => <Badge tone={statusTone(row.status)}>{row.status_label}</Badge>,
          },
          {
            key: 'documents',
            header: 'Documents',
            align: 'end',
            cell: (row) => row.documents_attached,
            className: 'tabular-nums',
          },
          {
            key: 'flags',
            header: 'Flags',
            cell: (row) =>
              row.open_exceptions > 0 ? (
                <Badge tone="danger" icon={<LuFlag aria-hidden="true" />}>
                  {row.flag_label ||
                    `${row.open_exceptions} ${row.open_exceptions === 1 ? 'exception' : 'exceptions'}`}
                </Badge>
              ) : (
                <span className="auditor-text-muted">—</span>
              ),
          },
          {
            key: 'action',
            header: 'Action',
            cell: (row) => (
              <Button
                size="sm"
                variant="outline"
                iconEnd={<LuArrowUpRight aria-hidden="true" />}
                aria-label={`View ${row.reference}`}
                onClick={(event) => {
                  event.stopPropagation();
                  onOpenRecord(row);
                }}
              >
                View
              </Button>
            ),
          },
        ]}
      />
    </AuditorFrame>
  );
}
