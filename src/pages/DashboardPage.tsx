import { DashboardDetailRow } from '../components/admin-dashboard/DashboardDetailRow.tsx';
import { DashboardEmptyState } from '../components/admin-dashboard/DashboardEmptyState.tsx';
import { DashboardLayout } from '../components/admin-dashboard/DashboardLayout.tsx';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import type { DashboardData, Navigate } from '../types';
import { DashboardPanel, PanelLink } from '../design-system/index.ts';
import { ActivityChart } from '../components/admin-dashboard/ActivityChart.tsx';
import { DashboardUserActivity } from '../components/admin-dashboard/DashboardUserActivity.tsx';
import { AccountOverview } from '../components/admin-dashboard/AccountOverview.tsx';
import { AdminActivityCharts } from '../components/admin-dashboard/AdminActivityCharts.tsx';
import { LuClipboardList, LuLayers, LuUsers, LuTruck } from 'react-icons/lu';
import { ConfigurationStats } from '../components/system-admin/ConfigurationWorkspace.tsx';
import { requisitionsApi } from '../api/requisitions/requisitions.ts';
import { suppliersApi, type ProcurementSupplier } from '../api/suppliers.ts';
import { requestCode } from '../utils/recordCodes.ts';
import { DashboardStats } from '../components/admin-dashboard/DashboardStats.tsx';
import { AdminDashboardSummary } from '../components/system-admin/AdminDashboardSummary.tsx';
import { formatDate } from '../lib/format/index.ts';
import { useRequestResult } from '../hooks/useRequestResult.ts';
import { dashboardDataSource } from '../api/admin-dashboard/dataSource.ts';

const loadProcurementRequests = async (signal: AbortSignal) => (await requisitionsApi.listAll(signal)).sort((a, b) => b.updated_at.localeCompare(a.updated_at));

export interface DashboardPageProps {
  data: DashboardData;
  days: number;
  navigate: Navigate;
  procurementView?: boolean;
  notice?: ReactNode;
}
export function DashboardPage({
  data,
  days,
  navigate,
  procurementView = false,
  notice,
}: DashboardPageProps) {
  const [procurementRevision, setProcurementRevision] = useState(0);
  const { data: procurementRecords = [], loading: procurementLoading, error: procurementError } = useRequestResult(
    loadProcurementRequests,
    'Approved requisitions could not be loaded.',
    procurementView,
    procurementRevision,
  );
  const [procurementSuppliers, setProcurementSuppliers] = useState<ProcurementSupplier[]>([]);
  const [supplierError, setSupplierError] = useState('');
  useEffect(() => {
    if (!procurementView) return;
    const controller = new AbortController();
    suppliersApi
      .listActive(controller.signal)
      .then(setProcurementSuppliers)
      .catch((reason: unknown) => {
        if (!controller.signal.aborted)
          setSupplierError(
            reason instanceof Error ? reason.message : 'Supplier data could not be loaded.',
          );
      });
    return () => controller.abort();
  }, [procurementView]);
  useEffect(() => {
    if (!procurementView) return;
    const changed = (event: Event) => {
      const path = (event as CustomEvent<{ path?: string }>).detail?.path ?? '';
      if (path.startsWith('/api/requisitions/')) setProcurementRevision((value) => value + 1);
    };
    window.addEventListener('greenhill:records-changed', changed);
    return () => window.removeEventListener('greenhill:records-changed', changed);
  }, [procurementView]);
  const approvedProcurementRecords = procurementRecords.filter(
    (record) => record.status === 'APPROVED',
  );
  const procurementRecentRequisitions = approvedProcurementRecords.slice(0, 4);
  const [initialDates] = useState(() => {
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
  const [dates, setDates] = useState(initialDates);
  const { from, to } = dates;
  const customRange = from !== initialDates.from || to !== initialDates.to;
  const validRange = Boolean(from && to && from <= to);
  const loadActivityRange = useCallback((signal: AbortSignal) => {
    const rangeDays = Math.floor((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000) + 1;
    return dashboardDataSource.load(rangeDays, '', signal, { from, to });
  }, [from, to]);
  const { data: selectedRangeData, loading: rangeLoading, error: rangeError } = useRequestResult(
    loadActivityRange,
    'Activity for the selected dates could not be loaded.',
    !procurementView && customRange && validRange,
    `${from}:${to}`,
    false,
  );
  const records = data.activity.records;
  const points = data.activity.points;
  const activity = customRange ? selectedRangeData?.activity ?? { total: 0, changePercent: null, points: [], records: [] } : data.activity;
  return (
    <div>
      {notice && <div className="mb-4">{notice}</div>}
      <DashboardLayout
        title="Administrator dashboard"
        className={procurementView ? '' : 'system-admin-dashboard'}
        showTitle={procurementView}
        showCalendar={procurementView}
        showOverview={procurementView}
        tailPanelOrder={procurementView ? undefined : ['users', 'recent', 'accounts']}
        panels={{
          filters: null,
          statistics: procurementView ? (
            <DashboardStats
              cards={[
                {
                  label: 'Purchase Orders',
                  value: '—',
                  note: 'Purchase order records are not available yet.',
                  icon: LuClipboardList,
                },
                {
                  label: 'Active RFQs',
                  value: '—',
                  note: 'RFQ records are not available yet.',
                  icon: LuLayers,
                },
                {
                  label: 'Supplier Quotations',
                  value: '—',
                  note: 'Quotations are not available yet.',
                  icon: LuUsers,
                },
                {
                  label: 'Deliveries',
                  value:
                    procurementLoading || procurementError
                      ? '—'
                      : procurementRecords.filter((record) =>
                          ['RECEIVED', 'DELIVERED', 'VERIFIED', 'DISPUTED'].includes(record.status),
                        ).length,
                  note: procurementLoading
                    ? 'Loading requisition delivery records…'
                    : procurementError || 'Requests at the delivery stage.',
                  icon: LuTruck,
                },
              ]}
            />
          ) : (
            <ConfigurationStats presentation="reference" configuredRoles={data.stats.configuredRoles} />
          ),
          activity: (
            <ActivityChart
              activity={activity}
              days={days}
              from={from}
              to={to}
              editableRange={!procurementView ? { from, to, onChange: (range) => setDates((current) => ({ ...current, ...range })) } : undefined}
              loading={!procurementView && customRange && rangeLoading}
              errorMessage={!procurementView && customRange ? rangeError : undefined}
              title={procurementView ? 'Procurement Activity Trend' : undefined}
              metricLabel={procurementView ? 'Procurement transactions' : undefined}
              summaryUnavailable={procurementView || (!procurementView && customRange && (!validRange || rangeLoading || Boolean(rangeError)))}
            />
          ),
          modules: !procurementView ? (
            <AdminDashboardSummary variant="module" />
          ) : (
            <AdminActivityCharts
              records={records}
              points={points}
              total={activity.total}
              variant={procurementView ? 'procurement-module' : 'module'}
              dataUnavailable={procurementView}
            />
          ),
          overview: !procurementView ? (
            <AdminDashboardSummary variant="overview" />
          ) : (
            <AdminActivityCharts
              records={records}
              points={points}
              total={activity.total}
              variant={procurementView ? 'procurement-overview' : 'overview'}
              dataUnavailable={procurementView}
            />
          ),
          users: (
            <DashboardPanel
              title={
                procurementView
                  ? `Approved Requisitions${procurementLoading || procurementError ? '' : ` (${approvedProcurementRecords.length})`}`
                  : 'User directory'
              }
              className="dashboard-users-card"
              action={
                <PanelLink
                  onClick={() => navigate(procurementView ? 'Requisitions' : 'Users & Permissions')}
                />
              }
            >
              {procurementView ? (
                <div className="space-y-2">
                  <p className="text-[9px] text-muted">
                    Pending action totals are not available yet.
                  </p>
                  {procurementLoading ? (
                    <p role="status" className="text-[10px] text-muted">
                      Loading approved requisitions…
                    </p>
                  ) : procurementError ? (
                    <p role="alert" className="text-[10px] text-rose-600">
                      {procurementError}
                      <button
                        type="button"
                        className="ml-2 underline"
                        onClick={() => setProcurementRevision((value) => value + 1)}
                      >
                        Retry
                      </button>
                    </p>
                  ) : procurementRecentRequisitions.length ? (
                    procurementRecentRequisitions.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-2 border-b border-line pb-2 last:border-0 last:pb-0"
                      >
                        <div className="min-w-0">
                          <strong className="block text-[10px] font-semibold">{item.title}</strong>
                          <span className="text-[9px] text-muted">{requestCode(item.id)}</span>
                        </div>
                        <span className="shrink-0 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 text-[8px] font-semibold text-emerald-700 dark:text-emerald-300">
                          {item.status_display || 'Approved'}
                        </span>
                      </div>
                    ))
                  ) : (
                    <p className="text-[10px] text-muted">
                      No approved requisitions are available.
                    </p>
                  )}
                </div>
              ) : (
                <DashboardUserActivity users={data.users.slice(0, 5)} showLastActive={false} />
              )}
            </DashboardPanel>
          ),
          recent: (
            <DashboardPanel
              title={procurementView ? 'Sourcing Deadlines' : 'Recent activity'}
              className="dashboard-recent-card"
              action={
                <PanelLink
                  onClick={() => navigate(procurementView ? 'Requisitions' : 'Support & activity')}
                />
              }
            >
              {procurementView ? (
                <div className="space-y-2">
                  <p className="text-[10px] text-muted">
                    RFQ closing dates and sourcing activity are not available yet.
                  </p>
                </div>
              ) : (
                <div className="dashboard-admin-feed">
                  {records.length ? (
                    records.slice(0, 3).map((record) => (
                      <article
                        className="dashboard-admin-event"
                        key={record.id}
                        title={record.details}
                      >
                        <div className="dashboard-admin-event-heading">
                          <strong>{record.action}</strong>
                          <time dateTime={record.date}>{formatDate(record.date)}</time>
                        </div>
                        <div className="dashboard-admin-event-meta">
                          <span className="dashboard-admin-event-module">
                            <i />
                            {record.module}
                          </span>
                          <span className="dashboard-admin-event-status">{record.status}</span>
                        </div>
                        <p>
                          {record.performedBy} · {record.details}
                        </p>
                      </article>
                    ))
                  ) : (
                    <DashboardEmptyState
                      text={
                        procurementView
                          ? 'No recent procurement activity matches these filters.'
                          : 'No recent admin changes.'
                      }
                    />
                  )}
                </div>
              )}
            </DashboardPanel>
          ),
          accounts: procurementView ? (
            <AccountOverview
              stats={data.stats}
              procurementView
              procurementApprovedCount={
                procurementLoading || procurementError ? null : approvedProcurementRecords.length
              }
            />
          ) : (
            <AccountOverview stats={data.stats} />
          ),
          configuration: (
            <DashboardPanel
              title={procurementView ? 'Contract & Supplier Status' : 'System configuration'}
              className="dashboard-config-card"
            >
              {procurementView ? (
                <div className="dashboard-module-summary">
                  <div>
                    <span>Active Suppliers</span>
                    <strong>{supplierError ? '—' : procurementSuppliers.length}</strong>
                  </div>
                  <div>
                    <span>Active Contracts</span>
                    <strong>—</strong>
                  </div>
                </div>
              ) : (
                <div className="dashboard-detail-list">
                  {data.configuration.length ? (
                    data.configuration
                      .slice(0, 4)
                      .map((item) => (
                        <DashboardDetailRow
                          key={item.id}
                          label={item.label}
                          value={item.value}
                          tone={
                            item.status === 'success'
                              ? 'success'
                              : item.status === 'warning'
                                ? 'warning'
                                : 'danger'
                          }
                          segments={
                            item.status === 'success' ? 8 : item.status === 'warning' ? 5 : 2
                          }
                          description={item.status}
                        />
                      ))
                  ) : (
                    <DashboardEmptyState text="No system configuration available." />
                  )}
                </div>
              )}
            </DashboardPanel>
          ),
        }}
      />
    </div>
  );
}
