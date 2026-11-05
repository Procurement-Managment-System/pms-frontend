import { DashboardLayout } from '../components/admin-dashboard/DashboardLayout.tsx';
import { useEffect, useState } from 'react';
import { LuFilter, LuRotateCcw } from 'react-icons/lu';
import type { DashboardData, Navigate } from '../types';
import { Card } from '../components/ui/Card.tsx';
import { ActivityChart } from '../components/admin-dashboard/ActivityChart.tsx';
import { Calendar } from '../components/admin-dashboard/Calendar.tsx';
import { DashboardUserActivity } from '../components/admin-dashboard/DashboardUserActivity.tsx';
import { AccountOverview } from '../components/admin-dashboard/AccountOverview.tsx';
import { AdminActivityCharts } from '../components/admin-dashboard/AdminActivityCharts.tsx';
import { activityPointDate } from '../utils/activityTimeline.ts';
import { LuClipboardList, LuLayers, LuUsers, LuTruck } from 'react-icons/lu';
import {
  ConfigurationOverview,
  ConfigurationStats,
} from '../components/system-admin/ConfigurationWorkspace.tsx';
import { requisitionsApi, type RequisitionRecord } from '../api/requisitions/requisitions.ts';
import { requestCode } from '../utils/recordCodes.ts';
import type { IconType } from 'react-icons';

interface DashboardPageProps {
  data: DashboardData;
  days: number;
  onPeriodChange: (days: number) => void;
  onRangeChange: (range: { from: string; to: string }) => void;
  navigate: Navigate;
  onWorkspaceChange: (id: string) => void;
  showConfigurationOverview?: boolean;
  procurementView?: boolean;
  systemAdminView?: boolean;
}
export function DashboardPage({
  data,
  days,
  onPeriodChange,
  onRangeChange,
  navigate,
  onWorkspaceChange,
  showConfigurationOverview = true,
  procurementView = false,
  systemAdminView = false,
}: DashboardPageProps) {
  const [procurementRecords, setProcurementRecords] = useState<RequisitionRecord[]>([]);
  const [procurementError, setProcurementError] = useState('');
  const [procurementLoading, setProcurementLoading] = useState(true);
  const [procurementRevision, setProcurementRevision] = useState(0);
  useEffect(() => {
    if (!procurementView) return;
    const controller = new AbortController();
    setProcurementLoading(true);
    setProcurementError('');
    requisitionsApi.listAll(controller.signal).then((rows) => {
      if (!controller.signal.aborted) setProcurementRecords(rows.filter((record) => record.status === 'APPROVED').sort((a, b) => b.updated_at.localeCompare(a.updated_at)));
    }).catch((reason: unknown) => {
      if (!controller.signal.aborted) {
        setProcurementRecords([]);
        setProcurementError(reason instanceof Error ? reason.message : 'Approved requisitions could not be loaded.');
      }
    }).finally(() => { if (!controller.signal.aborted) setProcurementLoading(false); });
    return () => controller.abort();
  }, [procurementRevision, procurementView]);
  useEffect(() => {
    if (!procurementView) return;
    const changed = (event: Event) => {
      const path = (event as CustomEvent<{ path?: string }>).detail?.path ?? '';
      if (path.startsWith('/api/requisitions/')) setProcurementRevision((value) => value + 1);
    };
    window.addEventListener('greenhill:records-changed', changed);
    return () => window.removeEventListener('greenhill:records-changed', changed);
  }, [procurementView]);
  const procurementRecentRequisitions = procurementRecords.slice(0, 4);
  const [dates] = useState(() => {
    const to = new Date();
    const from = new Date(to);
    from.setDate(from.getDate() - days + 1);
    const iso = (date: Date) =>
      new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Africa/Kampala',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(date);
    return { from: iso(from), to: iso(to) };
  });
  const [from, setFrom] = useState(dates.from);
  const [to, setTo] = useState(dates.to);
  const [module, setModule] = useState('All');
  const [status, setStatus] = useState('All');
  const [dateFilter, setDateFilter] = useState(false);
  const [filterError, setFilterError] = useState('');
  const records = data.activity.records.filter((record) => {
    const recordDate = Date.parse(record.date);
    return (
      (module === 'All' || record.module === module) &&
      (status === 'All' || record.status === status) &&
      (!dateFilter ||
        (!Number.isNaN(recordDate) &&
          recordDate >= Date.parse(from) &&
          recordDate <= Date.parse(to) + 86400000 - 1))
    );
  });
  const modules = [...new Set(data.activity.records.map((record) => record.module))];
  const statuses = [...new Set(data.activity.records.map((record) => record.status))];
  const sourcePoints =
    module !== 'All' || status !== 'All'
      ? data.activity.points.map((point) => ({
          ...point,
          value: records.filter((record) => record.date.slice(0, 10) === point.date).length,
        }))
      : data.activity.points;
  const points = sourcePoints.filter((point) => {
    if (!dateFilter) return true;
    const timestamp = activityPointDate(point, to);
    return timestamp >= Date.parse(from) && timestamp <= Date.parse(to) + 86400000 - 1;
  });
  const activity =
    dateFilter || module !== 'All' || status !== 'All'
      ? {
          ...data.activity,
          points,
          total: points.reduce((sum, point) => sum + point.value, 0),
          changePercent: null,
        }
      : data.activity;
  function updateDates(key: 'from' | 'to', value: string) {
    if (key === 'from') setFrom(value);
    else setTo(value);
    setDateFilter(true);
    const next = { from: key === 'from' ? value : from, to: key === 'to' ? value : to };
    if (
      next.from &&
      next.to &&
      next.from <= next.to &&
      Date.parse(next.to) - Date.parse(next.from) <= 365 * 86400000
    ) {
      setFilterError('');
      onRangeChange(next);
    } else setFilterError('Select a valid date range of at most 366 days.');
  }
  return (
    <div>
      <DashboardLayout
        title="Administrator dashboard"
        className={systemAdminView ? 'dashboard-layout--system-admin' : undefined}
        panels={{
          filters: (
            <section className={`dashboard-filters${procurementView ? ' procurement-dashboard-filters' : systemAdminView ? ' system-admin-dashboard-filters' : ''}`} aria-labelledby="dashboard-filter-title">
              <h2 id="dashboard-filter-title">Filter By</h2>
              {filterError && (
                <p role="alert" className="api-error">
                  {filterError}
                </p>
              )}
              <div className="dashboard-filter-controls">
                <label>
                  <span>From</span>
                  <input
                    type="date"
                    aria-label="From date"
                    value={from}
                    max={to}
                    onChange={(event) => updateDates('from', event.target.value)}
                  />
                </label>
                <label>
                  <span>To</span>
                  <input
                    type="date"
                    aria-label="To date"
                    value={to}
                    min={from}
                    onChange={(event) => updateDates('to', event.target.value)}
                  />
                </label>
                <label>
                  <span>{procurementView ? 'Procurement Unit' : 'Workspace'}</span>
                  <div className="dashboard-select">
                    <select
                      aria-label="Filter by workspace"
                      value={data.currentWorkspaceId}
                      onChange={(event) => onWorkspaceChange(event.target.value)}
                    >
                      {data.workspaces.map((workspace) => (
                        <option key={workspace.id} value={workspace.id}>
                          {workspace.name}
                        </option>
                      ))}
                    </select>
                    <LuFilter size={12} aria-hidden="true" />
                  </div>
                </label>
                <label>
                  <span>{procurementView ? 'Procurement Activity' : 'Module'}</span>
                  <div className="dashboard-select">
                    <select
                      aria-label="Filter by module"
                      value={module}
                      onChange={(event) => setModule(event.target.value)}
                    >
                      <option>All</option>
                      {modules.map((item) => (
                        <option key={item}>{item}</option>
                      ))}
                    </select>
                    <LuFilter size={12} aria-hidden="true" />
                  </div>
                </label>
                <label>
                  <span>{procurementView ? 'Request Status' : 'Status'}</span>
                  <div className="dashboard-select">
                    <select
                      aria-label="Filter by activity status"
                      value={status}
                      onChange={(event) => setStatus(event.target.value)}
                    >
                      <option>All</option>
                      {statuses.map((item) => (
                        <option key={item}>{item}</option>
                      ))}
                    </select>
                    <LuFilter size={12} aria-hidden="true" />
                  </div>
                </label>
                <button
                  className="dashboard-reset"
                  aria-label="Reset dashboard filters"
                  onClick={() => {
                    setFrom(dates.from);
                    setTo(dates.to);
                    setDateFilter(false);
                    setModule('All');
                    setStatus('All');
                    setFilterError('');
                    onPeriodChange(30);
                    onRangeChange(dates);
                  }}
                >
                  <LuRotateCcw size={12} />
                </button>
              </div>
            </section>
          ),
          statistics: procurementView ? (
            <section className="dashboard-stats" aria-label="Procurement overview">
              <ProcurementMetric label="Purchase Orders" value="—" note="Purchase-order data is not available from the backend." color="purple" icon={LuClipboardList} />
              <ProcurementMetric label="Active RFQs" value="—" note="RFQ records are not available from the backend." color="green" icon={LuLayers} />
              <ProcurementMetric label="Supplier Quotations" value="—" note="Supplier quotation records are not available from the backend." color="yellow" icon={LuUsers} />
              <ProcurementMetric label="Deliveries" value="—" note="The delivery endpoint is scoped to the requisition requester, not procurement officers." color="lavender" icon={LuTruck} />
            </section>
          ) : <ConfigurationStats />,
          calendar: <Calendar />,
          activity: (
            <ActivityChart
              activity={activity}
              days={days}
              onPeriodChange={onPeriodChange}
              from={from}
              to={to}
              title={procurementView ? 'Procurement Activity Trend' : undefined}
              metricLabel={procurementView ? 'Procurement transactions' : undefined}
              summaryUnavailable={procurementView}
            />
          ),
          modules: (
            <AdminActivityCharts
              records={records}
              points={points}
              total={activity.total}
              variant={procurementView ? 'procurement-module' : 'module'}
              dataUnavailable={procurementView}
            />
          ),
          overview: (
            <AdminActivityCharts
              records={records}
              points={points}
              total={activity.total}
              variant={procurementView ? 'procurement-overview' : 'overview'}
              dataUnavailable={procurementView}
            />
          ),
          users: (
            <Card
              title={procurementView ? `Approved Requisitions${procurementLoading || procurementError ? '' : ` (${procurementRecords.length})`}` : 'User activity'}
              className="dashboard-users-card"
              action={
                <button className="text-button" onClick={() => navigate(procurementView ? 'Requisitions' : 'Users & Permissions')}>
                  See All
                </button>
              }
            >
              {procurementView ? (
                <div className="space-y-2">
                  <p className="text-[9px] text-muted">Pending procurement action count is unavailable because method-assignment status is not returned by the backend.</p>
                  {procurementLoading ? <p role="status" className="text-[10px] text-muted">Loading approved requisitions…</p> : procurementError ? <p role="alert" className="text-[10px] text-rose-600">{procurementError}<button type="button" className="ml-2 underline" onClick={() => setProcurementRevision((value) => value + 1)}>Retry</button></p> : procurementRecentRequisitions.length ? procurementRecentRequisitions.map((item) => (
                    <div key={item.id} className="flex items-center justify-between gap-2 border-b border-line pb-2 last:border-0 last:pb-0">
                      <div className="min-w-0"><strong className="block text-[10px] font-semibold">{item.title}</strong><span className="text-[9px] text-muted">{requestCode(item.id)}</span></div>
                      <span className="shrink-0 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 text-[8px] font-semibold text-emerald-700 dark:text-emerald-300">{item.status_display || 'Approved'}</span>
                    </div>
                  )) : <p className="text-[10px] text-muted">No approved requisitions are available.</p>}
                </div>
              ) : <DashboardUserActivity users={data.users.slice(0, 5)} />}
            </Card>
          ),
          recent: (
            <Card
              title={procurementView ? 'Sourcing Deadlines' : 'Recent admin activity'}
              className="dashboard-recent-card"
              action={
                <button className="text-button" onClick={() => navigate(procurementView ? 'Requisitions' : 'Support & activity')}>
                  See All
                </button>
              }
            >
              {procurementView ? (
                <div className="space-y-2">
                  <p className="text-[10px] text-muted">RFQ closing dates and sourcing activity are not available from the backend.</p>
                </div>
              ) : <div className="dashboard-admin-feed">
                {records.length ? (
                  records.slice(0, 3).map((record) => (
                    <div key={record.id} title={record.details}>
                      <strong>{record.action}</strong>
                      <div>
                        <span>
                          <i />
                          {record.module}
                        </span>
                        <small>{new Date(record.date).toLocaleDateString('en-GB')}</small>
                      </div>
                      <p>
                        {record.performedBy} · {record.details}
                      </p>
                      <div className="dashboard-event-status">
                        <span className={record.status === 'Completed' ? 'success' : ''}>
                          {record.status}
                        </span>
                      </div>
                    </div>
                  ))
                ) : (
                  <p>{procurementView ? 'No recent procurement activity matches these filters.' : 'No activity matches these filters.'}</p>
                )}
              </div>}
            </Card>
          ),
          accounts: procurementView ? (
            <AccountOverview stats={data.stats} procurementView procurementApprovedCount={procurementLoading || procurementError ? null : procurementRecords.length} />
          ) : <AccountOverview stats={data.stats} />,
          configuration: (
            <Card title={procurementView ? 'Contract & Supplier Status' : 'System configuration'} className="dashboard-config-card">
              {procurementView ? (
                <div className="dashboard-module-summary">
                  {['Active Suppliers', 'Active Contracts'].map((label) => (
                    <div key={label}><span>{label}</span><strong>—</strong></div>
                  ))}
                </div>
              ) : (
              <div className="dashboard-config-list">
                {data.configuration.length ? (
                  data.configuration.slice(0, 4).map((item) => (
                    <div className={`config-row ${item.status}`} key={item.id}>
                      <div>
                        <span>{item.label}</span>
                        <strong>{item.value}</strong>
                      </div>
                      <div className="dashboard-config-segments" aria-label={item.status}>
                        {Array.from(
                          {
                            length:
                              item.status === 'success' ? 8 : item.status === 'warning' ? 5 : 2,
                          },
                          (_, index) => (
                            <i key={index} />
                          ),
                        )}
                      </div>
                    </div>
                  ))
                ) : (
                  <p>No system configuration available.</p>
                )}
              </div>
              )}
            </Card>
          ),
        }}
      />
      {showConfigurationOverview && <ConfigurationOverview navigate={navigate} />}
    </div>
  );
}

function ProcurementMetric({ label, value, note, color, icon: Icon }: { label: string; value: string; note: string; color: 'purple' | 'green' | 'yellow' | 'lavender'; icon: IconType }) {
  return <article className={`stat metric-card ${color}`} title={note}>
    <span>{label}</span>
    <div className="dashboard-stat-value"><strong>{value}</strong><span className="dashboard-stat-icon"><Icon size={18} aria-hidden="true"/></span></div>
    <small>{note}</small>
  </article>;
}
