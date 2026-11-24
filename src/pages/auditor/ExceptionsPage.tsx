import { useState } from 'react';
import {
  LuArrowUpRight,
  LuClock,
  LuFlag,
  LuSearchCheck,
  LuShieldAlert,
  LuTriangleAlert,
} from 'react-icons/lu';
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
  const [source, setSource] = useState('');
  const [page, setPage] = useState(1);
  const filters = { search: search.trim(), type, severity, status, source, page };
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
      description="Unusual or non-compliant transactions flagged for investigation."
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
            detail:
              summary?.records_affected != null
                ? `Across ${summary.records_affected} records`
                : undefined,
            icon: LuFlag,
          },
          {
            label: 'Under investigation',
            value: metricValue(loading, summary?.under_investigation),
            detail: 'Responses in progress',
            icon: LuSearchCheck,
          },
          {
            label: 'Awaiting response',
            value: metricValue(loading, summary?.awaiting_response),
            detail: summary?.overdue_responses ? `${summary.overdue_responses} overdue` : undefined,
            icon: LuClock,
          },
          {
            label: 'High risk',
            value: metricValue(loading, summary?.high_risk),
            detail: 'Review first',
            icon: LuTriangleAlert,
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
                    { value: 'open', label: 'Open and in progress' },
                    { value: '', label: 'All statuses' },
                    { value: 'resolved', label: 'Resolved' },
                  ]}
                />
                <Select
                  value={source}
                  onChange={(event) => change(setSource)(event.target.value)}
                  aria-label="Raised by"
                  options={[
                    { value: '', label: 'Raised by: anyone' },
                    { value: 'rule', label: 'System rules' },
                    { value: 'auditor', label: 'Auditors' },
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
            cell: (row) =>
              row.source === 'rule' ? (
                <span className="inline-flex items-center gap-1.5">
                  <LuShieldAlert className="text-muted" aria-hidden="true" />
                  {row.raised_by ?? 'System rule'}
                </span>
              ) : (
                (row.raised_by ?? '—')
              ),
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
