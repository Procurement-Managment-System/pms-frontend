import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DashboardPanel, PanelLink } from '../components/dashboard/index.ts';
import { OverviewStatusChart } from '../components/layout/OverviewCharts.tsx';
import { RoleDashboardLayout } from '../components/layout/RoleDashboardLayout.tsx';
import type { Navigate } from '../types';
import { CHART_COLOURS, seriesColour } from '../lib/chart/colours.ts';
import { DataTable } from '../components/data/index.ts';

const stockStatus = [
  { name: 'Available', value: 1102, colour: CHART_COLOURS.green },
  { name: 'Low stock', value: 18, colour: CHART_COLOURS.amber },
  { name: 'Out of stock', value: 6, colour: CHART_COLOURS.coral },
];

const categoryData = [
  { category: 'Stationery', quantity: 420 },
  { category: 'Classroom', quantity: 286 },
  { category: 'Office', quantity: 194 },
  { category: 'ICT', quantity: 128 },
  { category: 'Cleaning', quantity: 74 },
];

const deliveryStatus = [
  { name: 'Scheduled', value: 3, colour: CHART_COLOURS.blue },
  { name: 'In transit', value: 2, colour: CHART_COLOURS.purple },
  { name: 'Awaiting inspection', value: 2, colour: CHART_COLOURS.amber },
];

const recentMovements = [
  { item: 'Exercise books', movement: 'Received', quantity: '+120', date: '18 Nov 2026' },
  { item: 'Blue ballpoint pens', movement: 'Issued', quantity: '−36', date: '18 Nov 2026' },
  { item: 'Chalk boxes', movement: 'Received', quantity: '+40', date: '17 Nov 2026' },
  { item: 'Printer toner', movement: 'Issued', quantity: '−2', date: '17 Nov 2026' },
];

export function StoreManagerDashboard({ navigate }: { navigate: Navigate }) {
  return (
    <RoleDashboardLayout
      eyebrow="Store management workspace"
      title="Overview"
      description="A quick look at inventory, deliveries, goods receipts and stock issues."
      className="procurement-officer-dashboard store-manager-dashboard"
      actions={<span className="rounded-full border border-line bg-panel px-3 py-2 text-[10px] font-semibold tracking-wide text-muted">DEMO DATA · NOT LIVE</span>}
      metrics={[]}
    >
      <div className="overview-charts grid grid-cols-1 gap-4 xl:grid-cols-3">
        <DashboardPanel title="Stock Status" className="min-h-[250px]">
          <OverviewStatusChart
            label="Inventory stock status distribution"
            value="1,126"
            caption="items"
            items={stockStatus}
          />
        </DashboardPanel>

        <DashboardPanel title="Inventory by Category" className="min-h-[250px]">
          <p className="mb-2 mt-0 text-[10px] text-muted">quantities by store category.</p>
          <div className="h-[190px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryData} margin={{ top: 8, right: 8, left: -18, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--line)" />
                <XAxis dataKey="category" tick={{ fontSize: 10, fill: 'var(--muted)' }} axisLine={{ stroke: 'var(--line)' }} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: 'var(--muted)' }} axisLine={false} tickLine={false} />
                <Tooltip formatter={(value) => [value, 'Items']} />
                <Bar dataKey="quantity" name="Items" radius={[5, 5, 0, 0]} maxBarSize={40}>
                  {categoryData.map((item, index) => <Cell key={item.category} fill={seriesColour(index)} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </DashboardPanel>

        <DashboardPanel title="Delivery Status" className="min-h-[250px]">
          <OverviewStatusChart
            label="Store delivery status distribution"
            value="7"
            caption="deliveries"
            items={deliveryStatus}
          />
        </DashboardPanel>
      </div>

      <div className="overview-bottom grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(280px,1fr)]">
        <DashboardPanel title="Recent Stock Movements" action={<PanelLink onClick={() => navigate('Inventory & Stock')} />}>
          <DataTable
            label="Recent stock movements"
            framed={false}
            minWidthClass="min-w-120"
            rows={recentMovements}
            rowKey={(movement) => `${movement.item}-${movement.date}`}
            columns={[
              { key: 'item', header: 'Item', className: 'font-medium', cell: (movement) => movement.item },
              { key: 'movement', header: 'Movement', className: 'text-muted', cell: (movement) => movement.movement },
              { key: 'quantity', header: 'Quantity', align: 'end', cell: (movement) => movement.quantity },
              { key: 'date', header: 'Date', className: 'text-muted', cell: (movement) => movement.date },
            ]}
          />
        </DashboardPanel>

        <DashboardPanel title="Store Tasks" action={<PanelLink onClick={() => navigate('Delivery & Inspection')} />}>
          <div className="divide-y divide-line">
            {[
              { title: 'Inspect incoming deliveries', count: '3', page: 'Delivery & Inspection', detail: 'Awaiting inspection' },
              { title: 'Complete goods receipts', count: '2', page: 'Goods Receipts', detail: 'Pending receipt records' },
              { title: 'Review low-stock items', count: '18', page: 'Inventory & Stock', detail: 'Below reorder level' },
              { title: 'Resolve returns and damages', count: '4', page: 'Returns & Damages', detail: 'Open cases' },
            ].map((task) => (
              <button type="button" key={task.title} onClick={() => navigate(task.page)} className="flex w-full items-start gap-3 py-3 text-left first:pt-1 last:pb-1 hover:bg-surface/70">
                <span className="mt-0.5 grid size-4 shrink-0 place-items-center rounded border border-line bg-panel" aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <strong className="block text-[11px] font-medium text-content">{task.title}</strong>
                  <span className="mt-1 block text-[10px] text-muted">{task.count} · {task.detail} </span>
                </span>
              </button>
            ))}
          </div>
        </DashboardPanel>
      </div>
    </RoleDashboardLayout>
  );
}
