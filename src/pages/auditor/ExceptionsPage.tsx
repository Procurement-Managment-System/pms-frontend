import { useState } from 'react';
import { LuArrowUpRight, LuFiles, LuFlag, LuNotebookPen, LuTriangleAlert } from 'react-icons/lu';
import { auditorApi, type AuditException, type AuditRecordRef } from '../../api/audit/auditor.ts';
import { Badge, Button, SearchInput, Select, TableToolbar } from '../../design-system/index.ts';
import { formatDate } from '../../lib/format/index.ts';
import { AuditMetrics, AuditorFrame, ServerListTable } from './auditorShared.tsx';
import {
  metricValue,
  severityLabel,
  severityTone,
  statusTone,
  useAuditResource,
  formatCount,
} from './auditorHelpers.ts';

const PAGE_SIZE = 10;

export function ExceptionsPage({
  revision,
  onFlagException,
  onOpenRecord,
}: {
  /** Changes after an exception is flagged, so the list reloads. */
  revision: number;
  onFlagException: () => void;
  onOpenRecord: (record: Pick<AuditRecordRef, 'type' | 'id'>) => void;
}) {
  const [search, setSearch] = useState('');
  const [type, setType] = useState('');
  const [severity, setSeverity] = useState('');
  const [status, setStatus] = useState('open');
  const [page, setPage] = useState(1);
  const filters = { search: search.trim(), type, severity, status, page };
  const exceptions = useAuditResource(
    (signal) => auditorApi.exceptions(filters, signal),
    [JSON.stringify(filters), revision],
    'exceptions',
  );
  const options = useAuditResource(
    (signal) => auditorApi.formOptions(signal),
    [],
    'exception options',
  );
  const summary = exceptions.data?.summary;
  const loading = exceptions.loading && !exceptions.data;
  const count = exceptions.data?.count ?? 0;
  const change =
    <T,>(setter: (value: T) => void) =>
    (value: T) => {
      setter(value);
      setPage(1);
    };

  return (
    <AuditorFrame
      title="Exceptions"
      description="Unusual or non-compliant transactions flagged by auditors. Follow-up happens on findings."
      actions={
        <Button iconStart={<LuFlag aria-hidden="true" />} onClick={onFlagException}>
          Flag exception
        </Button>
      }
    >
      <AuditMetrics
        label="Exception summary"
        items={[
          {
            label: 'Open exceptions',
            value: metricValue(loading, summary?.open),
            detail: 'Not yet closed',
            icon: LuFlag,
          },
          {
            label: 'High risk',
            value: metricValue(loading, summary?.high_risk),
            detail: 'Review first',
            icon: LuTriangleAlert,
          },
          {
            label: 'Records affected',
            value: metricValue(loading, summary?.records_affected),
            detail: 'With an open exception',
            icon: LuFiles,
          },
          {
            label: 'In findings',
            value: metricValue(loading, summary?.in_findings),
            detail: 'Linked to a finding',
            icon: LuNotebookPen,
          },
        ]}
      />
      <ServerListTable<AuditException>
        title="Exceptions"
        countLabel={`${formatCount(count)} ${count === 1 ? 'exception' : 'exceptions'}`}
        label="Exceptions"
        rows={exceptions.data?.results ?? []}
        rowKey={(row) => row.id}
        loading={exceptions.loading}
        error={exceptions.error}
        onRetry={exceptions.reload}
        page={page}
        pageSize={PAGE_SIZE}
        count={count}
        onPageChange={setPage}
        minWidthClass="min-w-[980px]"
        empty={{ title: 'No exceptions match these filters.' }}
        toolbar={
          <TableToolbar
            search={
              <SearchInput
                value={search}
                onValueChange={change(setSearch)}
                placeholder="Search exception, record or type…"
                aria-label="Search exceptions"
              />
            }
            filters={
              <>
                <Select
                  value={type}
                  onChange={(event) => change(setType)(event.target.value)}
                  aria-label="Exception type"
                  options={[
                    { value: '', label: 'All types' },
                    ...(options.data?.exception_types ?? []),
                  ]}
                />
                <Select
                  value={severity}
                  onChange={(event) => change(setSeverity)(event.target.value)}
                  aria-label="Severity"
                  options={[
                    { value: '', label: 'All severities' },
                    { value: 'high', label: 'High' },
                    { value: 'medium', label: 'Medium' },
                    { value: 'low', label: 'Low' },
                  ]}
                />
                <Select
                  value={status}
                  onChange={(event) => change(setStatus)(event.target.value)}
                  aria-label="Status"
                  options={[
                    { value: 'open', label: 'Open' },
                    { value: 'closed', label: 'Closed' },
                    { value: '', label: 'All statuses' },
                  ]}
                />
              </>
            }
          />
        }
        columns={[
          {
            key: 'id',
            header: 'ID',
            cell: (row) => <strong>{row.reference}</strong>,
            className: 'whitespace-nowrap',
          },
          {
            key: 'record',
            header: 'Record',
            cell: (row) =>
              row.record ? (
                <>
                  <strong>{row.record.reference}</strong>
                  <span className="auditor-sub">{row.record.title}</span>
                </>
              ) : (
                '—'
              ),
          },
          { key: 'type', header: 'Exception', cell: (row) => row.type_label },
          {
            key: 'raised_by',
            header: 'Raised by',
            cell: (row) => row.raised_by ?? '—',
            hideBelow: 'lg',
          },
          {
            key: 'severity',
            header: 'Severity',
            cell: (row) => (
              <Badge tone={severityTone(row.severity)}>{severityLabel(row.severity)}</Badge>
            ),
          },
          {
            key: 'raised',
            header: 'Raised',
            cell: (row) => formatDate(row.raised_at),
            className: 'whitespace-nowrap',
          },
          {
            key: 'status',
            header: 'Status',
            cell: (row) => (
              <Badge tone={row.finding_reference ? 'brand' : statusTone(row.status)}>
                {row.finding_reference ? `In finding ${row.finding_reference}` : row.status_label}
              </Badge>
            ),
          },
          {
            key: 'action',
            header: 'Action',
            cell: (row) =>
              row.record ? (
                <Button
                  size="sm"
                  variant="outline"
                  iconEnd={<LuArrowUpRight aria-hidden="true" />}
                  aria-label={`View ${row.record.reference}`}
                  onClick={() => row.record && onOpenRecord(row.record)}
                >
                  View
                </Button>
              ) : null,
          },
        ]}
      />
    </AuditorFrame>
  );
}
