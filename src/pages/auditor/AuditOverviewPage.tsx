import { useState } from 'react';
import { LuCircleCheck, LuDownload, LuFiles, LuTriangleAlert, LuWallet } from 'react-icons/lu';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { auditorApi, type AuditOverview } from '../../api/audit/auditor.ts';
import { downloadCsv } from '../../api/reports/tabularExport.ts';
import { Badge, Button, DashboardPanel, PanelLink, Select } from '../../design-system/index.ts';
import { DataTable } from '../../components/data/index.ts';
import { CHART_COLOURS } from '../../lib/chart/colours.ts';
import { formatDate, formatMoney, formatMoneyCompact } from '../../lib/format/index.ts';
import { AuditMetrics, AuditNotice, AuditorFrame } from './auditorShared.tsx';
import {
  metricValue,
  PERIOD_OPTIONS,
  periodRange,
  useAuditResource,
  formatCount,
} from './auditorHelpers.ts';

import { RecentAuditTrail, RecentFindings } from './AuditOverviewPanels.tsx';

const PLAN_STATUS: Record<string, string> = {
  not_started: 'Not started',
  in_progress: 'In progress',
  completed: 'Completed',
};

const ratio = (part: string | null, whole: string | null) => {
  const a = Number(part);
  const b = Number(whole);
  return Number.isFinite(a) && Number.isFinite(b) && b > 0
    ? Math.min(100, Math.round((a / b) * 100))
    : 0;
};

export function AuditOverviewPage({ navigate }: { navigate: (page: string) => void }) {
  const [period, setPeriod] = useState('year');
  const range = periodRange(period);
  const overview = useAuditResource(
    (signal) => auditorApi.overview(range, signal),
    [range.date_from, range.date_to],
    'the audit overview',
  );

  const data: AuditOverview | null = overview.data;
  const loading = overview.loading;
  const totals = data?.totals;
  const money = data?.financial_position;
  const maxException = Math.max(1, ...(data?.exceptions_by_type ?? []).map((item) => item.count));

  const exportOverview = () => {
    if (!data) return;
    downloadCsv(
      `audit-overview-${range.date_from}-to-${range.date_to}`,
      ['Measure', 'Value'],
      [
        ['Period', `${range.date_from} to ${range.date_to}`],
        ['Procurement records', totals?.records ?? ''],
        ['Approvals completed', totals?.approvals_completed ?? ''],
        ['Committed spend (UGX)', totals?.committed_spend ?? ''],
        ['Open exceptions', totals?.open_exceptions ?? ''],
        ['Approved budget (UGX)', money?.approved_budget ?? ''],
        ['Invoiced (UGX)', money?.invoiced ?? ''],
        ['Paid (UGX)', money?.paid ?? ''],
        ...data.exceptions_by_type.map((item) => [`Exceptions: ${item.label}`, item.count]),
      ],
    );
  };

  return (
    <AuditorFrame
      title="Audit overview"
      description={`${formatDate(range.date_from)} – ${formatDate(range.date_to)} · All schools`}
      actions={
        <>
          <Select
            value={period}
            onChange={(event) => setPeriod(event.target.value)}
            options={PERIOD_OPTIONS}
            aria-label="Period"
          />
          <Button
            variant="outline"
            iconStart={<LuDownload aria-hidden="true" />}
            onClick={exportOverview}
            disabled={!data}
          >
            Export
          </Button>
        </>
      }
    >
      {overview.error && (
        <AuditNotice>
          {overview.error}{' '}
          <button type="button" className="auditor-link" onClick={overview.reload}>
            Try again
          </button>
        </AuditNotice>
      )}

      <AuditMetrics
        label="Audit summary"
        items={[
          {
            label: 'Procurement records',
            value: metricValue(loading, totals?.records),
            detail: 'Requisitions to payments',
            icon: LuFiles,
          },
          {
            label: 'Approvals completed',
            value: metricValue(loading, totals?.approvals_completed),
            detail:
              totals?.approvals_within_target_percent != null
                ? `${totals.approvals_within_target_percent}% within target time`
                : undefined,
            icon: LuCircleCheck,
          },
          {
            label: 'Committed spend',
            value: loading ? '…' : formatMoneyCompact(totals?.committed_spend),
            detail:
              totals?.purchase_orders != null
                ? `Across ${formatCount(totals.purchase_orders)} purchase orders`
                : undefined,
            icon: LuWallet,
          },
          {
            label: 'Open exceptions',
            value: metricValue(loading, totals?.open_exceptions),
            detail:
              totals?.high_risk_exceptions != null
                ? `${totals.high_risk_exceptions} high risk`
                : undefined,
            icon: LuTriangleAlert,
          },
        ]}
      />

      <div className="auditor-grid auditor-grid--wide-left">
        <DashboardPanel
          title="Procurement activity"
          action={
            <PanelLink onClick={() => navigate('Procurement records')}>
              Procurement records
            </PanelLink>
          }
        >
          {data?.activity.length ? (
            <div
              className="auditor-chart"
              role="img"
              aria-label="Requisitions, purchase orders and payments by month"
            >
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.activity} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid stroke="var(--line)" vertical={false} />
                  <XAxis
                    dataKey="month"
                    tickLine={false}
                    axisLine={false}
                    tick={{ fill: 'var(--muted)', fontSize: 11 }}
                  />
                  <YAxis
                    allowDecimals={false}
                    tickLine={false}
                    axisLine={false}
                    tick={{ fill: 'var(--muted)', fontSize: 11 }}
                  />
                  <Tooltip cursor={{ fill: 'var(--table)' }} />
                  <Legend iconType="square" wrapperStyle={{ fontSize: 12 }} />
                  <Bar
                    dataKey="requisitions"
                    name="Requisitions"
                    fill={CHART_COLOURS.purple}
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="purchase_orders"
                    name="Purchase orders"
                    fill={CHART_COLOURS.green}
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="payments"
                    name="Payments"
                    fill={CHART_COLOURS.amber}
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="auditor-empty" role={loading ? 'status' : undefined}>
              {loading ? 'Loading activity…' : 'No procurement activity in this period.'}
            </p>
          )}
        </DashboardPanel>

        <DashboardPanel
          title="Financial position"
          action={
            <PanelLink onClick={() => navigate('Financial records')}>Financial records</PanelLink>
          }
        >
          {money && (money.approved_budget || money.committed) ? (
            <>
              {[
                ['Approved budget', money.approved_budget, 100, CHART_COLOURS.purple],
                [
                  'Committed (purchase orders)',
                  money.committed,
                  ratio(money.committed, money.approved_budget),
                  CHART_COLOURS.lilac,
                ],
                [
                  'Invoiced',
                  money.invoiced,
                  ratio(money.invoiced, money.approved_budget),
                  CHART_COLOURS.blue,
                ],
                ['Paid', money.paid, ratio(money.paid, money.approved_budget), CHART_COLOURS.green],
              ].map(([label, value, percent, colour]) => (
                <div key={label as string} className="auditor-meter">
                  <div className="auditor-meter__top">
                    <span>{label as string}</span>
                    <strong>{formatMoneyCompact(value as string | null)}</strong>
                  </div>
                  <div className="auditor-bar">
                    <i style={{ width: `${percent as number}%`, background: colour as string }} />
                  </div>
                </div>
              ))}
              {Number(money.paid_above_receipts) > 0 && (
                <AuditNotice>
                  <strong>{formatMoney(money.paid_above_receipts)} paid above receipts.</strong>{' '}
                  {money.orders_paid_above_receipts ?? 0} purchase{' '}
                  {money.orders_paid_above_receipts === 1 ? 'order needs' : 'orders need'} review.
                </AuditNotice>
              )}
            </>
          ) : (
            <p className="auditor-empty">
              {loading ? 'Loading financial position…' : 'No financial figures for this period.'}
            </p>
          )}
        </DashboardPanel>
      </div>

      <div className="auditor-grid auditor-grid--wide-left">
        <DashboardPanel
          title="Audit plan"
          action={
            <PanelLink onClick={() => navigate('Compliance review')}>Compliance review</PanelLink>
          }
        >
          <DataTable
            framed={false}
            label="Audit plan"
            rows={data?.audit_plan ?? []}
            rowKey={(row) => row.id}
            loading={loading}
            empty={{ title: 'No audit areas planned yet.' }}
            minWidthClass="min-w-[560px]"
            columns={[
              { key: 'area', header: 'Audit area', cell: (row) => <strong>{row.area}</strong> },
              { key: 'sample', header: 'Sample', cell: (row) => `${row.sample_size} records` },
              {
                key: 'progress',
                header: 'Progress',
                cell: (row) => {
                  const percent = row.sample_size
                    ? Math.round((row.reviewed / row.sample_size) * 100)
                    : 0;
                  return (
                    <div
                      className="auditor-progress"
                      aria-label={`${row.reviewed} of ${row.sample_size} reviewed`}
                    >
                      <div className="auditor-bar">
                        <i style={{ width: `${percent}%` }} />
                      </div>
                      <span>{percent}%</span>
                    </div>
                  );
                },
              },
              {
                key: 'status',
                header: 'Status',
                cell: (row) => (
                  <Badge
                    tone={
                      row.status === 'completed'
                        ? 'success'
                        : row.status === 'in_progress'
                          ? 'info'
                          : 'neutral'
                    }
                  >
                    {PLAN_STATUS[row.status] ?? row.status}
                  </Badge>
                ),
              },
              {
                key: 'due',
                header: 'Due',
                cell: (row) => formatDate(row.due_date),
                className: 'whitespace-nowrap',
              },
            ]}
          />
        </DashboardPanel>

        <DashboardPanel
          title="Exceptions by type"
          action={<PanelLink onClick={() => navigate('Audit exceptions')} />}
        >
          {data?.exceptions_by_type.length ? (
            <ul className="m-0 list-none p-0">
              {data.exceptions_by_type.map((item) => (
                <li key={item.type} className="auditor-meter">
                  <div className="auditor-meter__top">
                    <span>{item.label}</span>
                    <strong>{item.count}</strong>
                  </div>
                  <div className="auditor-bar auditor-bar--danger">
                    <i style={{ width: `${Math.round((item.count / maxException) * 100)}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="auditor-empty">
              {loading ? 'Loading exceptions…' : 'No open exceptions.'}
            </p>
          )}
        </DashboardPanel>
      </div>

      <div className="auditor-grid auditor-grid--wide-left">
        <RecentAuditTrail navigate={navigate} />
        <RecentFindings navigate={navigate} />
      </div>
    </AuditorFrame>
  );
}
