import { useState } from 'react';
import { LuDownload, LuFlag, LuX } from 'react-icons/lu';
import { activityApi, type AuditActivityRecord } from '../../api/activity.ts';
import { auditUnavailableMessage } from '../../api/audit/auditor.ts';
import { downloadCsv } from '../../api/reports/tabularExport.ts';
import { DataTable } from '../../components/data/index.ts';
import {
  Badge,
  Button,
  DashboardPanel,
  DatePicker,
  SearchInput,
  Select,
  TableToolbar,
} from '../../design-system/index.ts';
import { formatDate, formatDateTime, formatTime } from '../../lib/format/index.ts';
import { AuditNotice, AuditorFrame, ServerListTable } from './auditorShared.tsx';
import { periodRange, useAuditResource, formatCount } from './auditorHelpers.ts';
import {
  AUDIT_ACTIONS,
  actionLabel,
  actionTone,
  changeSummary,
  deviceSummary,
  fieldChanges,
  fieldLabel,
} from './auditTrailFormat.ts';

const PAGE_SIZE = 10;
const MODULES = [
  'requisitions',
  'approvals',
  'suppliers',
  'evaluations',
  'contracts',
  'deliveries',
  'stores',
  'finance',
  'catalogue',
  'configuration',
  'reports',
  'users',
];

export function AuditTrailPage({ onFlagException }: { onFlagException: (search: string) => void }) {
  const defaults = periodRange('30');
  const [search, setSearch] = useState('');
  const [action, setAction] = useState('');
  const [module, setModule] = useState('');
  const [dateFrom, setDateFrom] = useState(defaults.date_from);
  const [dateTo, setDateTo] = useState(defaults.date_to);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<AuditActivityRecord | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');
  const filters = { search: search.trim(), action, module, date_from: dateFrom, date_to: dateTo };
  const events = useAuditResource(
    (signal) => activityApi.auditLogs({ ...filters, page, page_size: PAGE_SIZE }, signal),
    [JSON.stringify(filters), page],
    'the audit trail',
  );
  const count = events.data?.count ?? 0;
  const change =
    <T,>(setter: (value: T) => void) =>
    (value: T) => {
      setter(value);
      setPage(1);
    };

  const exportEvents = async () => {
    setExporting(true);
    setExportError('');
    try {
      const rows = await activityApi.auditLogsAll(filters);
      downloadCsv(
        `audit-trail-${dateFrom}-to-${dateTo}`,
        ['Date and time', 'User', 'Action', 'Module', 'Record', 'Change', 'Status', 'IP address'],
        rows.map((row) => [
          formatDateTime(row.created_at),
          row.actor_name || 'System',
          actionLabel(row),
          fieldLabel(row.module),
          row.object_repr,
          changeSummary(row),
          row.status,
          row.ip_address ?? '',
        ]),
      );
    } catch (reason) {
      setExportError(auditUnavailableMessage(reason, 'the audit trail'));
    } finally {
      setExporting(false);
    }
  };

  return (
    <AuditorFrame
      title="Audit trail"
      description="Trace actions and changes made to procurement records."
      actions={
        <Button
          variant="outline"
          iconStart={<LuDownload aria-hidden="true" />}
          loading={exporting}
          disabled={!count}
          onClick={() => void exportEvents()}
        >
          Export
        </Button>
      }
    >
      {exportError && <AuditNotice>{exportError}</AuditNotice>}
      <div className={selected ? 'auditor-grid auditor-grid--side' : undefined}>
        <ServerListTable<AuditActivityRecord>
          title="Events"
          countLabel={`${formatCount(count)} ${count === 1 ? 'event' : 'events'}`}
          label="Audit trail events"
          rows={events.data?.results ?? []}
          rowKey={(row) => row.id}
          loading={events.loading}
          error={events.error}
          onRetry={events.reload}
          page={page}
          pageSize={PAGE_SIZE}
          count={count}
          onPageChange={setPage}
          minWidthClass="min-w-[720px]"
          empty={{ title: 'No events match these filters.' }}
          activeRow={{ activeKey: selected?.id, onActivate: setSelected }}
          toolbar={
            <TableToolbar
              search={
                <SearchInput
                  value={search}
                  onValueChange={change(setSearch)}
                  placeholder="Search record or change…"
                  aria-label="Search events"
                />
              }
              filters={
                <>
                  <Select
                    value={action}
                    onChange={(event) => change(setAction)(event.target.value)}
                    aria-label="Action"
                    options={[{ value: '', label: 'All actions' }, ...AUDIT_ACTIONS]}
                  />
                  <Select
                    value={module}
                    onChange={(event) => change(setModule)(event.target.value)}
                    aria-label="Module"
                    options={[
                      { value: '', label: 'All modules' },
                      ...MODULES.map((value) => ({ value, label: fieldLabel(value) })),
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
                </>
              }
            />
          }
          columns={[
            {
              key: 'time',
              header: 'Date and time',
              cell: (row) => (
                <>
                  {formatDate(row.created_at)}
                  <span className="auditor-sub tabular-nums">{formatTime(row.created_at)}</span>
                </>
              ),
              className: 'whitespace-nowrap',
            },
            {
              key: 'user',
              header: 'User',
              cell: (row) => (
                <>
                  <strong>{row.actor_name || 'System'}</strong>
                  {row.actor_role && <span className="auditor-sub">{row.actor_role}</span>}
                </>
              ),
            },
            {
              key: 'action',
              header: 'Action',
              cell: (row) => <Badge tone={actionTone(row.action)}>{actionLabel(row)}</Badge>,
            },
            {
              key: 'module',
              header: 'Module',
              cell: (row) => fieldLabel(row.module),
              hideBelow: '2xl',
            },
            {
              key: 'record',
              header: 'Record',
              cell: (row) => <strong>{row.object_repr || '—'}</strong>,
            },
            { key: 'change', header: 'Change', cell: (row) => changeSummary(row) },
          ]}
        />
        {selected && (
          <EventDetails
            event={selected}
            onClose={() => setSelected(null)}
            onFlagException={onFlagException}
          />
        )}
      </div>
    </AuditorFrame>
  );
}

function EventDetails({
  event,
  onClose,
  onFlagException,
}: {
  event: AuditActivityRecord;
  onClose: () => void;
  onFlagException: (search: string) => void;
}) {
  const changes = fieldChanges(event);
  return (
    <DashboardPanel
      title="Event details"
      action={
        <Button size="sm" variant="outline" aria-label="Close event details" onClick={onClose}>
          <LuX aria-hidden="true" />
        </Button>
      }
    >
      <dl className="auditor-kv">
        <dt>Event</dt>
        <dd>EVT-{event.id}</dd>
        <dt>Time</dt>
        <dd>{formatDateTime(event.created_at)} EAT</dd>
        <dt>User</dt>
        <dd>
          {event.actor_name || 'System'}
          {event.actor_role && <span className="auditor-sub">{event.actor_role}</span>}
        </dd>
        <dt>Action</dt>
        <dd>
          <Badge tone={actionTone(event.action)}>{actionLabel(event)}</Badge>{' '}
          {fieldLabel(event.module)}
        </dd>
        <dt>Record</dt>
        <dd>{event.object_repr || '—'}</dd>
        <dt>Result</dt>
        <dd>{fieldLabel(event.status)}</dd>
        <dt>Device</dt>
        <dd>{deviceSummary(event)}</dd>
      </dl>
      <p className="auditor-doc-group mt-5">Changes</p>
      <DataTable
        framed={false}
        label="Changed fields"
        rows={changes}
        rowKey={(row) => row.field}
        empty={{ title: 'No field changes were recorded.' }}
        minWidthClass="min-w-0"
        columns={[
          { key: 'field', header: 'Field', cell: (row) => <strong>{row.field}</strong> },
          {
            key: 'before',
            header: 'Before',
            cell: (row) => <del className="auditor-changes text-danger-text">{row.before}</del>,
          },
          {
            key: 'after',
            header: 'After',
            cell: (row) => (
              <ins className="auditor-changes font-bold text-success-text no-underline">
                {row.after}
              </ins>
            ),
          },
        ]}
      />
      {event.details && (
        <>
          <p className="auditor-doc-group mt-5">Details</p>
          <p className="m-0">{event.details}</p>
        </>
      )}
      {event.status !== 'success' && (
        <div className="mt-4">
          <AuditNotice>This action did not complete successfully ({event.status}).</AuditNotice>
        </div>
      )}
      <Button
        variant="outline"
        fullWidth
        className="mt-4 border-danger-border text-danger-text"
        iconStart={<LuFlag aria-hidden="true" />}
        onClick={() => onFlagException(event.object_repr)}
      >
        Flag exception
      </Button>
    </DashboardPanel>
  );
}
