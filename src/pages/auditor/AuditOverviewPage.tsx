import { LuArrowUpRight, LuBanknote, LuFiles, LuHistory, LuReceipt } from 'react-icons/lu';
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
import {
  auditorApi,
  humanizeCode,
  type AuditAttentionItem,
  type AuditRecordRef,
} from '../../api/audit/auditor.ts';
import { downloadCsv } from '../../api/reports/tabularExport.ts';
import { Badge, Button, DashboardPanel, PanelLink } from '../../design-system/index.ts';
import { DataTable } from '../../components/data/index.ts';
import { CHART_COLOURS } from '../../lib/chart/colours.ts';
import { formatDate, formatDateTime, formatMoneyCompact } from '../../lib/format/index.ts';
import { AuditMetrics, AuditNotice, AuditorFrame } from './auditorShared.tsx';
import { formatCount, metricValue, statusTone, useAuditResource } from './auditorHelpers.ts';
import {
  CountBars,
  RecentAuditTrail,
  RecentFindings,
  RecentPayments,
} from './AuditOverviewPanels.tsx';

/**
 * The auditor's landing page. Every figure comes from `GET /api/audit/overview/`; a panel the
 * backend does not send data for yet (monthly activity, money totals) is not shown.
 */
export function AuditOverviewPage({
  navigate,
  onOpenRecord,
}: {
  navigate: (page: string) => void;
  onOpenRecord: (record: Pick<AuditRecordRef, 'type' | 'id'>) => void;
}) {
  const overview = useAuditResource(
    (signal) => auditorApi.overview({}, signal),
    [],
    'the audit overview',
  );
  const data = overview.data;
  const loading = overview.loading && !data;
  const approvals = data?.approvals;
  const procurement = data?.procurement;
  const financial = data?.financial;

  const exportOverview = () => {
    if (!data) return;
    const rows: (string | number | null)[][] = [
      ['Generated', data.generated_at],
      ['Requisitions', procurement?.total_requisitions ?? null],
      ['Purchase orders', procurement?.purchase_orders ?? null],
      ['Deliveries', procurement?.deliveries ?? null],
      ['Contracts', procurement?.contracts ?? null],
      ['Awaiting approval', approvals?.pending ?? null],
      ['Approved', approvals?.approved ?? null],
      ['Returned for revision', approvals?.returned ?? null],
      ['Rejected', approvals?.rejected ?? null],
      ['Active delegations', approvals?.active_delegations ?? null],
      ['Payments recorded', financial?.payments_recorded ?? null],
      ['Audit events', data.audit_items.total],
      ...data.procurement.by_status.map((item) => [`Requisitions: ${item.label}`, item.count]),
      ...data.financial.by_payment_status.map((item) => [`Payments: ${item.label}`, item.count]),
      ...data.attention.counts.map((item) => [`Attention: ${item.label}`, item.count]),
      ...data.audit_items.by_module.map((item) => [`Audit events: ${item.label}`, item.count]),
    ];
    downloadCsv(
      `audit-overview-${(data.generated_at ?? '').slice(0, 10) || 'export'}`,
      ['Measure', 'Value'],
      rows,
    );
  };

  return (
    <AuditorFrame
      title="Audit overview"
      className="auditor-overview"
      description={
        data?.generated_at
          ? `All schools · All dates · Updated ${formatDateTime(data.generated_at)}`
          : 'All schools · All dates'
      }
      actions={
        <Button variant="outline" onClick={exportOverview} disabled={!data}>
          Export
        </Button>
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
            label: 'Requisitions',
            value: metricValue(loading, procurement?.total_requisitions),
            detail:
              approvals?.pending != null
                ? `${formatCount(approvals.pending)} awaiting approval`
                : undefined,
            icon: LuFiles,
          },
          {
            label: 'Purchase orders',
            value: metricValue(loading, procurement?.purchase_orders),
            detail:
              procurement?.deliveries != null && procurement.contracts != null
                ? `${formatCount(procurement.deliveries)} deliveries · ${formatCount(procurement.contracts)} contracts`
                : undefined,
            icon: LuReceipt,
          },
          {
            label: 'Payments recorded',
            value: metricValue(loading, financial?.payments_recorded),
            detail:
              financial?.budget_exceptions_requested != null
                ? `${formatCount(financial.budget_exceptions_requested)} budget exceptions requested`
                : undefined,
            icon: LuBanknote,
          },
          {
            label: 'Audit events',
            value: metricValue(loading, data?.audit_items.total),
            detail: data?.audit_items.by_module.length
              ? `Across ${data.audit_items.by_module.length} modules`
              : undefined,
            icon: LuHistory,
          },
        ]}
      />

      <div className="auditor-grid auditor-grid--wide-left">
        <DashboardPanel
          title="Procurement activity"
          description={data?.activity.length ? undefined : 'Requisitions by status'}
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
            <CountBars
              items={procurement?.by_status ?? []}
              empty={loading ? 'Loading activity…' : 'No requisitions recorded yet.'}
            />
          )}
        </DashboardPanel>

        <DashboardPanel title="Approvals">
          {approvals ? (
            <dl className="auditor-kv">
              <dt>Awaiting approval</dt>
              <dd>{metricValue(false, approvals.pending)}</dd>
              <dt>Approved</dt>
              <dd>{metricValue(false, approvals.approved)}</dd>
              <dt>Returned for revision</dt>
              <dd>{metricValue(false, approvals.returned)}</dd>
              <dt>Rejected</dt>
              <dd>{metricValue(false, approvals.rejected)}</dd>
              <dt>Active delegations</dt>
              <dd>{metricValue(false, approvals.active_delegations)}</dd>
            </dl>
          ) : (
            <p className="auditor-empty">
              {loading ? 'Loading approvals…' : 'No approval figures.'}
            </p>
          )}
        </DashboardPanel>
      </div>

      <div className="auditor-grid auditor-grid--wide-left">
        <DashboardPanel
          title="Requisitions needing attention"
          description="Emergency, returned, rejected, disputed, budget exceptions and legal holds"
        >
          <DataTable<AuditAttentionItem>
            framed={false}
            label="Requisitions needing attention"
            rows={data?.attention.items ?? []}
            rowKey={(row) => row.id}
            loading={loading}
            empty={{ title: 'No requisitions need attention.' }}
            minWidthClass="min-w-[640px]"
            columns={[
              {
                key: 'title',
                header: 'Requisition',
                cell: (row) => (
                  <>
                    <strong>{row.title || `Requisition ${row.id}`}</strong>
                    {row.department && <span className="auditor-sub">{row.department}</span>}
                  </>
                ),
              },
              {
                key: 'reasons',
                header: 'Why',
                cell: (row) => (
                  <span className="flex flex-wrap gap-1">
                    {row.reasons.map((reason) => (
                      <Badge key={reason} tone="danger">
                        {reason}
                      </Badge>
                    ))}
                  </span>
                ),
              },
              {
                key: 'status',
                header: 'Status',
                cell: (row) => (
                  <Badge tone={statusTone(row.status)}>{humanizeCode(row.status)}</Badge>
                ),
                hideBelow: 'lg',
              },
              {
                key: 'updated',
                header: 'Updated',
                cell: (row) => formatDate(row.updated_at),
                className: 'whitespace-nowrap',
              },
              {
                key: 'action',
                header: 'Action',
                cell: (row) => (
                  <Button
                    size="sm"
                    variant="outline"
                    iconEnd={<LuArrowUpRight aria-hidden="true" />}
                    aria-label={`View ${row.title || `requisition ${row.id}`}`}
                    onClick={() => onOpenRecord({ type: 'requisition', id: row.id })}
                  >
                    View
                  </Button>
                ),
              },
            ]}
          />
        </DashboardPanel>

        <DashboardPanel
          title="Attention by reason"
          action={<PanelLink onClick={() => navigate('Audit exceptions')}>Exceptions</PanelLink>}
        >
          <CountBars
            items={data?.attention.counts ?? []}
            tone="danger"
            empty={loading ? 'Loading…' : 'Nothing needs attention.'}
          />
        </DashboardPanel>
      </div>

      <div className="auditor-grid auditor-grid--wide-left">
        <RecentPayments
          rows={financial?.recent_payments ?? []}
          loading={loading}
          navigate={navigate}
        />

        <DashboardPanel title="Requisitions by payment status">
          <CountBars
            items={financial?.by_payment_status ?? []}
            empty={loading ? 'Loading…' : 'No payment figures yet.'}
          />
          {data?.financial_position && (
            <dl className="auditor-kv mt-4">
              <dt>Approved budget</dt>
              <dd>{formatMoneyCompact(data.financial_position.approved_budget)}</dd>
              <dt>Committed</dt>
              <dd>{formatMoneyCompact(data.financial_position.committed)}</dd>
              <dt>Invoiced</dt>
              <dd>{formatMoneyCompact(data.financial_position.invoiced)}</dd>
              <dt>Paid</dt>
              <dd>{formatMoneyCompact(data.financial_position.paid)}</dd>
            </dl>
          )}
        </DashboardPanel>
      </div>

      <div className="auditor-grid auditor-grid--wide-left">
        <RecentAuditTrail
          rows={(data?.audit_items.recent ?? []).slice(0, 5)}
          loading={loading}
          navigate={navigate}
        />
        <RecentFindings navigate={navigate} />
      </div>
    </AuditorFrame>
  );
}
