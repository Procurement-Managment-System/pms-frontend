import { useState, type CSSProperties } from 'react';
import { LuAward, LuFileText, LuPackageCheck, LuSearch, LuShoppingCart, LuTruck } from 'react-icons/lu';
import { DashboardLayout } from '../components/admin-dashboard/DashboardLayout.tsx';
import { DashboardFilters } from '../components/admin-dashboard/DashboardFilters.tsx';
import { DashboardStats } from '../components/admin-dashboard/DashboardStats.tsx';
import { ActivityChart } from '../components/admin-dashboard/ActivityChart.tsx';
import { AdminActivityCharts } from '../components/admin-dashboard/AdminActivityCharts.tsx';
import { AccountOverview } from '../components/admin-dashboard/AccountOverview.tsx';
import { DashboardPanel } from '../components/dashboard/index.ts';
import { SearchableSelect } from '../design-system/ui/index.ts';

const submissionPoints = [
  ['2026-10-13', 2], ['2026-10-15', 1], ['2026-10-17', 3], ['2026-10-19', 2],
  ['2026-10-22', 4], ['2026-10-24', 1], ['2026-10-26', 3], ['2026-10-28', 2],
  ['2026-10-30', 5], ['2026-11-02', 3], ['2026-11-04', 4], ['2026-11-06', 2], ['2026-11-09', 5],
].map(([date, value]) => ({ date: String(date), label: String(date), value: Number(value) }));
const categories = [
  ['Office supplies', 28], ['IT & electronics', 22], ['Furniture', 18], ['Cleaning', 14], ['Other', 10], ['Safety equipment', 8],
] as const;
const orders = [
  ['PO-2026-0418', 'Office stationery', 'UGX 4.8M', 'In progress'],
  ['PO-2026-0392', 'Laptop accessories', 'UGX 8.2M', 'Delivered'],
  ['PO-2026-0361', 'Office furniture', 'UGX 6.5M', 'Delivered'],
];
export function SupplierDashboard() {
  const [category, setCategory] = useState('All');
  const [status, setStatus] = useState('All');
  const stats = [
    { label: 'Total Quotes', value: '—', icon: LuFileText, note: 'Live supplier data unavailable' },
    { label: 'RFQs / Opportunities', value: '—', icon: LuSearch, note: 'Live supplier data unavailable' },
    { label: 'Active Purchase Orders', value: '—', icon: LuShoppingCart, note: 'Live supplier data unavailable' },
    { label: 'Awards', value: '—', icon: LuAward, note: 'Live supplier data unavailable' },
  ];
  return <DashboardLayout title="Supplier dashboard" className="supplier-dashboard" panels={{
    filters: <DashboardFilters onReset={() => { setCategory('All'); setStatus('All'); }}>
      <label><span>From</span><div className="supplier-filter-field"><input type="date" aria-label="From date" value="2026-10-12" readOnly /></div></label>
      <label><span>To</span><div className="supplier-filter-field"><input type="date" aria-label="To date" value="2026-11-10" readOnly /></div></label>
      <label><span>Workspace</span><div className="supplier-filter-field"><SearchableSelect aria-label="Workspace"><option>All zones</option><option>Central</option><option>Eastern</option></SearchableSelect></div></label>
      <label><span>Category</span><div className="supplier-filter-field"><SearchableSelect aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value)}><option>All</option>{categories.map(([name]) => <option key={name}>{name}</option>)}</SearchableSelect></div></label>
      <label><span>Purchase order</span><div className="supplier-filter-field"><SearchableSelect aria-label="Purchase order"><option>All</option>{orders.map(([po]) => <option key={po}>{po}</option>)}</SearchableSelect></div></label>
      <label><span>Status</span><div className="supplier-filter-field"><SearchableSelect aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}><option>All</option><option>Approved</option><option>Pending</option><option>Rejected</option></SearchableSelect></div></label>
    </DashboardFilters>,
    statistics: <DashboardStats cards={stats} />,
    activity: <ActivityChart
      activity={{ total: 37, changePercent: 14, points: submissionPoints, records: [] }}
      from="2026-10-12" to="2026-11-10" title="Quote Submissions" metricLabel="Submitted quotes" valueLabel="Quote submissions"
    />,
    modules: <AdminActivityCharts records={[]} points={[]} total={12} variant="procurement-module" title="Supplier activity by category" metricLabel="quotes" groupsOverride={categories.map(([label, value]) => ({ label, value }))} />,
    overview: <AdminActivityCharts records={[]} points={[]} total={12} variant="procurement-overview" title="Quote Status" metricLabel="quotes" barsOverride={[{ label: 'Approved', value: 9, tooltipLabel: 'Approved quotes' }, { label: 'Pending', value: 2, tooltipLabel: 'Pending quotes' }, { label: 'Rejected', value: 1, tooltipLabel: 'Rejected quotes' }]} />,
    users: <DashboardPanel title="Top Categories"><div className="supplier-category-list">{categories.slice(0, 4).map(([label, value]) => <div key={label}><div><span>{label}</span><b>{value}%</b></div><i><em style={{ width: `${value * 3}%` }} /></i></div>)}</div></DashboardPanel>,
    recent: <DashboardPanel title="Purchase Order Summary"><div className="supplier-order-list">{orders.map(([po, title, amount, state]) => <article key={po}><div><strong>{po}</strong><span>{title}</span></div><div><b>{amount}</b><small className={state === 'Delivered' ? 'delivered' : 'in-progress'}>{state}</small></div></article>)}</div></DashboardPanel>,
    accounts: <AccountOverview title="Supplier Portfolio" stats={{ totalUsers: 12, activeUsers: 3, pendingActivation: 1, inactiveUsers: 8, configuredRoles: 0 }} segmentsOverride={[{ label: 'Active contracts', value: 3, color: '#4cc777' }, { label: 'Open orders', value: 1, color: '#deb251' }, { label: 'Delivered orders', value: 8, color: '#eb6a82' }]} centerValue="12" centerLabel="supplier records" unitLabel="records" />,
    configuration: <DashboardPanel title="Supplier Summary"><div className="supplier-summary"><div><LuPackageCheck /><span>Active contracts</span><b>3</b></div><div><LuShoppingCart /><span>Open purchase orders</span><b>1</b></div><div><LuTruck /><span>Completed deliveries</span><b>8</b></div></div><h3 className="supplier-performance-heading">Performance Overview</h3><div className="supplier-performance">{[['92%', 'On-time delivery'], ['88%', 'Quality compliance'], ['95%', 'Contract completion']].map(([value, label]) => <div key={label}><span className="supplier-gauge" style={{ '--gauge-value': value } as CSSProperties}><b>{value}</b></span><small>{label}</small></div>)}</div></DashboardPanel>,
  }} />;
}
