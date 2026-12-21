import { useDashboardGreeting } from '../hooks/useDashboardGreeting.ts';
import { useEffect, useState } from 'react';
import { LuArrowUpRight, LuBoxes, LuClipboardList, LuPackageCheck, LuTruck } from 'react-icons/lu';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  intakeOrderStatus,
  storesReceivingApi,
  type GoodsReceipt,
  type IntakeOrder,
  type StoresPage,
} from '../api/stores/receiving.ts';
import { storesStockApi, type StockItem } from '../api/stores/stock.ts';
import { storesReportingApi } from '../api/stores/reporting.ts';
import { DashboardPanel, PanelLink } from '../components/dashboard/index.ts';
import { DataTable } from '../components/data/index.ts';
import { OverviewGauge, OverviewStatusChart } from '../components/layout/OverviewCharts.tsx';
import { RoleDashboardLayout } from '../components/layout/RoleDashboardLayout.tsx';
import { Badge, type BadgeTone } from '../design-system/index.ts';
import { CHART_COLOURS } from '../lib/chart/colours.ts';
import { formatDate } from '../lib/format/index.ts';
import type { Navigate } from '../types';

type DashboardData = {
  orders: StoresPage<IntakeOrder> | null;
  receipts: StoresPage<GoodsReceipt> | null;
  stock: StockItem[] | null;
  lowStock: StockItem[] | null;
  sage: number | null;
};

const emptyData: DashboardData = {
  orders: null,
  receipts: null,
  stock: null,
  lowStock: null,
  sage: null,
};

function statusTone(status: string): BadgeTone {
  if (status === 'RECEIVED' || status === 'ACKNOWLEDGED') return 'success';
  if (status === 'PARTIALLY_RECEIVED') return 'warning';
  if (status === 'DISPUTED') return 'danger';
  return 'info';
}

function receiptMonths(receipts: GoodsReceipt[]) {
  const grouped = new Map<string, number>();
  receipts.forEach((receipt) => {
    const key = receipt.received_at.slice(0, 7);
    if (key) grouped.set(key, (grouped.get(key) ?? 0) + 1);
  });
  return [...grouped.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .slice(-6)
    .map(([key, count]) => ({
      month: formatDate(`${key}-01`).split(' ')[1] ?? key,
      count,
    }));
}

export function StoreManagerDashboard({ navigate }: { navigate: Navigate }) {
  const greeting = useDashboardGreeting();
  const [data, setData] = useState<DashboardData>(emptyData);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState<string[]>([]);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    void Promise.allSettled([
      storesReceivingApi.orders(1, '', signal),
      storesReceivingApi.receipts(1, '', signal),
      storesStockApi.items('', false, signal),
      storesStockApi.items('', true, signal),
      storesReportingApi.sageCount('PENDING', signal),
    ])
      .then(([orders, receipts, stock, lowStock, sage]) => {
        if (signal.aborted) return;
        const failures: string[] = [];
        const read = <T,>(result: PromiseSettledResult<T>, label: string): T | null => {
          if (result.status === 'fulfilled') return result.value;
          failures.push(label);
          return null;
        };
        setData({
          orders: read(orders, 'purchase orders'),
          receipts: read(receipts, 'goods receipts'),
          stock: read(stock, 'inventory'),
          lowStock: read(lowStock, 'low-stock items'),
          sage: read(sage, 'Sage syncs')?.count ?? null,
        });
        setFailed(failures);
      })
      .finally(() => {
        if (!signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  const orders = data.orders?.results ?? [];
  const receipts = data.receipts?.results ?? [];
  const lowStockCount = data.lowStock?.length ?? null;
  const deliveryStatus = [
    {
      name: 'Complete',
      value: orders.filter((order) => order.status === 'RECEIVED').length,
      colour: CHART_COLOURS.green,
    },
    {
      name: 'Partially received',
      value: orders.filter((order) => order.status === 'PARTIALLY_RECEIVED').length,
      colour: CHART_COLOURS.amber,
    },
    {
      name: 'Awaiting delivery',
      value: orders.filter((order) => !['RECEIVED', 'PARTIALLY_RECEIVED'].includes(order.status))
        .length,
      colour: CHART_COLOURS.purple,
    },
  ];
  const completePercent = orders.length
    ? Math.round((deliveryStatus[0].value / orders.length) * 100)
    : 0;
  const receiptActivity = receiptMonths(receipts);
  const unitsOnHand = data.stock?.reduce((total, item) => total + item.quantity_on_hand, 0) ?? null;
  const inventoryHealth = data.stock?.length
    ? Math.round(((data.stock.length - (lowStockCount ?? 0)) / data.stock.length) * 100)
    : data.stock
      ? 100
      : null;
  const value = (current: number | null | undefined) =>
    loading ? '…' : (current?.toLocaleString() ?? '—');
  const metrics = [
    {
      label: 'Pending deliveries',
      value: value(data.orders?.count),
      detail: 'Purchase orders awaiting goods',
      icon: LuTruck,
      tone: 'violet' as const,
      onClick: () => navigate('Purchase Orders'),
    },
    {
      label: 'Goods received',
      value: value(data.receipts?.count),
      detail: 'Draft and verified receipts',
      icon: LuPackageCheck,
      tone: 'green' as const,
      onClick: () => navigate('Goods Received Notes'),
    },
    {
      label: 'Low-stock items',
      value: value(lowStockCount),
      detail: 'At or below reorder level',
      icon: LuBoxes,
      tone: 'amber' as const,
      onClick: () => navigate('Inventory & Stock'),
    },
    {
      label: 'Pending Sage syncs',
      value: value(data.sage),
      detail: 'Receipts awaiting finance sync',
      icon: LuClipboardList,
      tone: 'blue' as const,
      onClick: () => navigate('Reports & Analytics'),
    },
  ];

  return (
    <RoleDashboardLayout
      eyebrow="Stores"
      title={greeting}
      description="Monitor stock, deliveries and receiving activity."
      className="store-manager-dashboard"
      metrics={metrics}
    >
      {failed.length > 0 && (
        <div role="alert" className="operations-message operations-message--warning">
          <span>Some live information could not be loaded: {failed.join(', ')}.</span>
        </div>
      )}

      <div className="operations-chart-grid">
        <DashboardPanel title="Delivery status">
          {loading ? (
            <p className="operations-empty" role="status">
              Loading delivery status…
            </p>
          ) : (
            <OverviewStatusChart
              label="Purchase order delivery status"
              value={`${completePercent}%`}
              caption="complete"
              items={deliveryStatus}
            />
          )}
        </DashboardPanel>

        <DashboardPanel title="Recent receipt activity">
          {loading ? (
            <p className="operations-empty" role="status">
              Loading receipt activity…
            </p>
          ) : receiptActivity.length ? (
            <div
              className="operations-chart"
              role="img"
              aria-label="Recent goods receipts by month"
            >
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={receiptActivity}
                  margin={{ top: 12, right: 8, left: -24, bottom: 0 }}
                >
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
                  <Bar
                    dataKey="count"
                    name="Receipts"
                    fill={CHART_COLOURS.purple}
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="operations-empty">
              <strong>No receipt activity yet</strong>
              <p>Monthly receipt activity will appear here.</p>
            </div>
          )}
        </DashboardPanel>

        <DashboardPanel title="Inventory health">
          {loading ? (
            <p className="operations-empty" role="status">
              Loading inventory health…
            </p>
          ) : (
            <OverviewGauge
              percent={inventoryHealth}
              caption="In stock"
              left={{ value: value(unitsOnHand), label: 'Units on hand' }}
              right={{ value: value(lowStockCount), label: 'Low stock' }}
              description="Share of inventory items above their reorder level"
            />
          )}
        </DashboardPanel>
      </div>

      <div className="operations-bottom-grid">
        <DashboardPanel
          title="Recent purchase orders"
          action={<PanelLink onClick={() => navigate('Purchase Orders')} />}
        >
          <DataTable
            framed={false}
            label="Recent purchase orders"
            rows={orders.slice(0, 5)}
            rowKey={(order) => order.id}
            loading={loading}
            empty={{ title: 'No purchase orders are awaiting goods.' }}
            minWidthClass="min-w-[520px]"
            columns={[
              {
                key: 'order',
                header: 'Purchase order',
                cell: (order) => (
                  <button
                    type="button"
                    className="font-semibold text-brand-600 hover:underline"
                    onClick={() => navigate('Purchase Orders')}
                  >
                    {order.number}
                  </button>
                ),
              },
              { key: 'supplier', header: 'Supplier', cell: (order) => order.supplier_name },
              {
                key: 'expected',
                header: 'Expected delivery',
                cell: (order) => formatDate(order.expected_delivery_date),
              },
              {
                key: 'status',
                header: 'Status',
                cell: (order) => (
                  <Badge tone={statusTone(order.status)} dot>
                    {intakeOrderStatus(order.status)}
                  </Badge>
                ),
              },
            ]}
          />
        </DashboardPanel>

        <DashboardPanel
          title="Actions needed"
          action={<PanelLink onClick={() => navigate('Purchase Orders')} />}
        >
          <div className="divide-y divide-line">
            {orders[0] && (
              <button
                type="button"
                className="operations-task"
                onClick={() => navigate('Purchase Orders')}
              >
                <LuTruck aria-hidden="true" />
                <span>
                  <strong>Receive {orders[0].number}</strong>
                  <small>
                    {orders[0].supplier_name} · Expected{' '}
                    {formatDate(orders[0].expected_delivery_date)}
                  </small>
                </span>
                <LuArrowUpRight aria-hidden="true" />
              </button>
            )}
            {(lowStockCount ?? 0) > 0 && (
              <button
                type="button"
                className="operations-task"
                onClick={() => navigate('Inventory & Stock')}
              >
                <LuBoxes aria-hidden="true" />
                <span>
                  <strong>
                    Review {lowStockCount} low-stock {lowStockCount === 1 ? 'item' : 'items'}
                  </strong>
                  <small>Check reorder levels and available quantities.</small>
                </span>
                <LuArrowUpRight aria-hidden="true" />
              </button>
            )}
            {(data.sage ?? 0) > 0 && (
              <button
                type="button"
                className="operations-task"
                onClick={() => navigate('Reports & Analytics')}
              >
                <LuClipboardList aria-hidden="true" />
                <span>
                  <strong>
                    Review {data.sage} pending Sage {data.sage === 1 ? 'sync' : 'syncs'}
                  </strong>
                  <small>Receipts are waiting to sync.</small>
                </span>
                <LuArrowUpRight aria-hidden="true" />
              </button>
            )}
            {!loading && !orders[0] && !(lowStockCount ?? 0) && !(data.sage ?? 0) && (
              <div className="operations-empty">
                <LuPackageCheck size={28} aria-hidden="true" />
                <strong>You're all caught up</strong>
                <p>No Store Manager actions need attention.</p>
              </div>
            )}
          </div>
        </DashboardPanel>
      </div>
    </RoleDashboardLayout>
  );
}
