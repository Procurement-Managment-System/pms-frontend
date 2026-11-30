import { useEffect, useRef, useState } from 'react';
import { LuChevronDown, LuDownload, LuFlag } from 'react-icons/lu';
import type { AuditActivityRecord } from '../../api/activity.ts';
import {
  AUDIT_AREAS,
  MAIN_ROLES,
  MORE_ROLES,
  activityWorkspaceApi,
  isNotAvailable,
  roleName,
  type IssueTarget,
  type RoleCounts,
} from '../../api/audit/workspace.ts';
import { auditUnavailableMessage } from '../../api/audit/auditor.ts';
import { downloadCsv } from '../../api/reports/tabularExport.ts';
import { DataTable } from '../../components/data/index.ts';
import {
  Badge,
  Button,
  DatePicker,
  Drawer,
  SearchInput,
  Select,
  TableToolbar,
} from '../../design-system/index.ts';
import { formatDate, formatDateTime, formatTime } from '../../lib/format/index.ts';
import { AuditNotice, AuditorFrame, ServerListTable } from './auditorShared.tsx';
import { formatCount, periodRange, useAuditResource } from './auditorHelpers.ts';
import {
  AUDIT_ACTIONS,
  actionLabel,
  actionTone,
  changeSummary,
  fieldChanges,
  fieldLabel,
} from './auditTrailFormat.ts';

const PAGE_SIZE = 10;
/** The module filter, used while the server cannot filter by role and area yet. */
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

type RoleSupport = 'checking' | 'yes' | 'no';

/** Who did what, and when: the audit trail, by role and by area. */
export function ActivityPage({ onRaiseIssue }: { onRaiseIssue: (target: IssueTarget) => void }) {
  const defaults = periodRange('30');
  const [role, setRole] = useState('');
  const [search, setSearch] = useState('');
  const [action, setAction] = useState('');
  const [area, setArea] = useState('');
  const [module, setModule] = useState('');
  const [dateFrom, setDateFrom] = useState(defaults.date_from);
  const [dateTo, setDateTo] = useState(defaults.date_to);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<AuditActivityRecord | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');

  const base = { search: search.trim(), action, date_from: dateFrom, date_to: dateTo };
  const [counts, setCounts] = useState<RoleCounts | null>(null);
  const [support, setSupport] = useState<RoleSupport>('checking');
  const countKey = JSON.stringify([base, area]);
  useEffect(() => {
    const controller = new AbortController();
    const [filters, areaKey] = JSON.parse(countKey) as [typeof base, string];
    const types = AUDIT_AREAS.find((item) => item.value === areaKey)?.types.join(',');
    activityWorkspaceApi
      .roleCounts({ ...filters, object_type: types }, controller.signal)
      .then((result) => {
        setCounts(result);
        setSupport('yes');
      })
      .catch((reason: unknown) => {
        if (controller.signal.aborted) return;
        setCounts(null);
        // Without roles on the server, the page keeps the module filter and hides the role tabs.
        setSupport((current) =>
          isNotAvailable(reason) ? 'no' : current === 'checking' ? 'no' : current,
        );
      });
    return () => controller.abort();
  }, [countKey]);

  const byRole = support === 'yes';
  const filters = byRole
    ? {
        ...base,
        role,
        object_type: AUDIT_AREAS.find((item) => item.value === area)?.types.join(','),
      }
    : { ...base, module };
  const events = useAuditResource(
    (signal) => activityWorkspaceApi.events({ ...filters, page, page_size: PAGE_SIZE }, signal),
    [JSON.stringify(filters), page, support === 'checking'],
    'the activity',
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
      const rows = await activityWorkspaceApi.allEvents(filters);
      downloadCsv(
        `activity-${dateFrom}-to-${dateTo}`,
        ['When', 'Who', 'Role', 'Action', 'Area', 'Record', 'Change'],
        rows.map((row) => [
          formatDateTime(row.created_at),
          row.actor_name || 'System',
          roleName(row.actor_role),
          actionLabel(row),
          fieldLabel(row.module),
          row.object_repr,
          changeSummary(row),
        ]),
      );
    } catch (reason) {
      setExportError(auditUnavailableMessage(reason, 'the activity'));
    } finally {
      setExporting(false);
    }
  };

  const countFor = (key: string) => counts?.counts.find((item) => item.role === key)?.count ?? 0;

  return (
    <AuditorFrame
      title="Activity"
      description="Who did what, and when."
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
      <section className="auditor-stack" aria-label="Activity">
        {byRole && counts && (
          <RoleTabs
            value={role}
            total={counts.total}
            countFor={countFor}
            onChange={(next) => {
              setRole(next);
              setPage(1);
            }}
          />
        )}
        <ServerListTable<AuditActivityRecord>
          title="Events"
          countLabel={`${formatCount(count)} ${count === 1 ? 'event' : 'events'}`}
          label="Activity events"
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
                  placeholder="Search"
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
                  {byRole ? (
                    <Select
                      value={area}
                      onChange={(event) => change(setArea)(event.target.value)}
                      aria-label="Area"
                      options={[
                        { value: '', label: 'All areas' },
                        ...AUDIT_AREAS.map(({ value, label }) => ({ value, label })),
                      ]}
                    />
                  ) : (
                    <Select
                      value={module}
                      onChange={(event) => change(setModule)(event.target.value)}
                      aria-label="Area"
                      options={[
                        { value: '', label: 'All areas' },
                        ...MODULES.map((value) => ({ value, label: fieldLabel(value) })),
                      ]}
                    />
                  )}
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
              header: 'When',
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
              header: 'Who',
              cell: (row) => (
                <>
                  <strong>{row.actor_name || 'System'}</strong>
                  {row.actor_role && (
                    <span className="auditor-sub">{roleName(row.actor_role)}</span>
                  )}
                </>
              ),
            },
            {
              key: 'action',
              header: 'Action',
              cell: (row) => <Badge tone={actionTone(row.action)}>{actionLabel(row)}</Badge>,
            },
            {
              key: 'record',
              header: 'Record',
              cell: (row) => <strong>{row.object_repr || '—'}</strong>,
            },
            { key: 'change', header: 'Change', cell: (row) => changeSummary(row), hideBelow: 'xl' },
          ]}
        />
      </section>
      {selected && (
        <EventDrawer
          event={selected}
          onClose={() => setSelected(null)}
          onRaiseIssue={() => {
            onRaiseIssue({
              kind: 'event',
              audit_log_id: selected.id,
              label: selected.object_repr || `Event ${selected.id}`,
            });
            setSelected(null);
          }}
        />
      )}
    </AuditorFrame>
  );
}

/** All, the five main roles, and the rest under "More". */
function RoleTabs({
  value,
  total,
  countFor,
  onChange,
}: {
  value: string;
  total: number;
  countFor: (role: string) => number;
  onChange: (role: string) => void;
}) {
  const more = useRef<HTMLDetailsElement>(null);
  const moreActive = MORE_ROLES.find((item) => item.key === value);
  const tab = (key: string, label: string, count: number) => (
    <button
      key={key || 'all'}
      type="button"
      aria-pressed={value === key}
      className={`auditor-role-tab${value === key ? ' auditor-role-tab--on' : ''}`}
      onClick={() => onChange(key)}
    >
      {label}
      <span>{formatCount(count)}</span>
    </button>
  );
  return (
    <div className="auditor-role-tabs" role="group" aria-label="Show activity of">
      {tab('', 'All', total)}
      {MAIN_ROLES.map((item) => tab(item.key, item.label, countFor(item.key)))}
      <details ref={more} className="auditor-role-more">
        <summary className={`auditor-role-tab${moreActive ? ' auditor-role-tab--on' : ''}`}>
          {moreActive ? moreActive.label : 'More'}
          <LuChevronDown size={14} aria-hidden="true" />
        </summary>
        <div className="auditor-role-menu">
          {MORE_ROLES.map((item) => (
            <button
              key={item.key}
              type="button"
              aria-pressed={value === item.key}
              onClick={() => {
                onChange(item.key);
                if (more.current) more.current.open = false;
              }}
            >
              <span>{item.label}</span>
              <small>{formatCount(countFor(item.key))}</small>
            </button>
          ))}
        </div>
      </details>
    </div>
  );
}

/** One event: who, what, when, and the values that changed. */
function EventDrawer({
  event,
  onClose,
  onRaiseIssue,
}: {
  event: AuditActivityRecord;
  onClose: () => void;
  onRaiseIssue: () => void;
}) {
  const changes = fieldChanges(event);
  return (
    <Drawer
      open
      onClose={onClose}
      title={event.object_repr || actionLabel(event)}
      description={<Badge tone={actionTone(event.action)}>{actionLabel(event)}</Badge>}
    >
      <Button
        className="auditor-drawer-action"
        iconStart={<LuFlag aria-hidden="true" />}
        onClick={onRaiseIssue}
      >
        Raise issue
      </Button>
      <dl className="auditor-facts">
        <div>
          <dt>Who</dt>
          <dd>
            {event.actor_name || 'System'}
            {event.actor_role && <span className="auditor-sub">{roleName(event.actor_role)}</span>}
          </dd>
        </div>
        <div>
          <dt>What</dt>
          <dd>
            {event.details && event.details !== event.object_repr
              ? event.details
              : event.object_repr || '—'}
            <span className="auditor-sub">{fieldLabel(event.module)}</span>
          </dd>
        </div>
        <div>
          <dt>When</dt>
          <dd>{formatDateTime(event.created_at)}</dd>
        </div>
      </dl>
      {event.status !== 'success' && (
        <AuditNotice>This action did not complete ({event.status}).</AuditNotice>
      )}
      {changes.length > 0 && (
        <>
          <h3 className="auditor-drawer-heading">Changes</h3>
          <DataTable
            framed={false}
            label="Changes"
            rows={changes}
            rowKey={(row) => row.field}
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
        </>
      )}
    </Drawer>
  );
}
