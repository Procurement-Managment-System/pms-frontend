import { useState, type CSSProperties } from 'react';
import { LuCheck, LuCircleDollarSign, LuClock3, LuFileText, LuPackageCheck, LuShoppingCart, LuTruck } from 'react-icons/lu';
import { DashboardLayout } from '../components/admin-dashboard/DashboardLayout.tsx';
import { DashboardFilters } from '../components/admin-dashboard/DashboardFilters.tsx';
import { DashboardStats } from '../components/admin-dashboard/DashboardStats.tsx';
import { Card } from '../components/ui/Card.tsx';

const submissions = [2, 4, 3, 6, 4, 7, 3, 5, 2, 6, 4, 7];
const categories = [
  ['Office supplies', 28], ['IT & electronics', 22], ['Furniture', 18], ['Cleaning', 14], ['Other', 10],
] as const;
const orders = [
  ['PO-2026-0418', 'Office stationery', 'UGX 4.8M', 'In progress'],
  ['PO-2026-0392', 'Laptop accessories', 'UGX 8.2M', 'Delivered'],
  ['PO-2026-0361', 'Office furniture', 'UGX 6.5M', 'Delivered'],
];
const activity = [
  ['Quote #Q-00123', 'Approved', 'PO #4567', 'Today, 10:24 AM', 'approved'],
  ['Invoice #INV-0045', 'Paid', 'PO #4552', 'Yesterday, 4:12 PM', 'paid'],
  ['Quote #Q-00120', 'Pending', 'PO #4548', 'Apr 14, 2025', 'pending'],
  ['PO #4561', 'Created', 'Awaiting your quote', 'Apr 12, 2025', 'created'],
  ['Quote #Q-00118', 'Rejected', 'PO #4540', 'Apr 10, 2025', 'rejected'],
];

export function SupplierDashboard() {
  const [category, setCategory] = useState('All');
  const [status, setStatus] = useState('All');
  const stats = [
    { label: 'Total Quote Submissions', value: '12', icon: LuFileText },
    { label: 'Approved Quotes', value: '9', icon: LuCheck },
    { label: 'Pending Quotes', value: '2', icon: LuClock3 },
    { label: 'Rejected Quotes', value: '1', icon: LuCircleDollarSign },
  ];
  return <DashboardLayout title="Supplier dashboard" panels={{
    filters: <DashboardFilters>
      <label><span>Date range</span><div className="supplier-filter-field"><input type="text" aria-label="Date range" value="01 Apr 2025 – 30 Apr 2025" readOnly /></div></label>
      <label><span>Zone</span><div className="supplier-filter-field"><select aria-label="Zone"><option>All</option><option>Central</option><option>Eastern</option></select></div></label>
      <label><span>Category</span><div className="supplier-filter-field"><select aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value)}><option>All</option>{categories.map(([name]) => <option key={name}>{name}</option>)}</select></div></label>
      <label><span>Purchase order</span><div className="supplier-filter-field"><select aria-label="Purchase order"><option>All</option>{orders.map(([po]) => <option key={po}>{po}</option>)}</select></div></label>
      <label><span>Status</span><div className="supplier-filter-field"><select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}><option>All</option><option>Approved</option><option>Pending</option><option>Rejected</option></select></div></label>
    </DashboardFilters>,
    statistics: <DashboardStats cards={stats} />,
    activity: <Card title="Quote Submissions" className="supplier-submissions-card">
      <div className="supplier-bar-chart" role="img" aria-label="Quote submissions over the last twelve months: 2, 4, 3, 6, 4, 7, 3, 5, 2, 6, 4, 7">
        <div className="supplier-chart-grid">{[8, 6, 4, 2, 0].map((n) => <span key={n}>{n}</span>)}</div>
        <div className="supplier-bars">{submissions.map((height, i) => <div key={i}><i style={{ height: `${height / 8 * 100}%` }} /><span>{['May','Jun','Jul','Aug','Sep','Oct','Nov','Dec','Jan','Feb','Mar','Apr'][i]}</span></div>)}</div>
      </div>
    </Card>,
    modules: <Card title="Quote Status" className="supplier-status-card">
      <div className="supplier-status-content"><div className="supplier-donut"><div><span>Total</span><strong>12</strong></div></div><ul><li><i className="approved"/><span>Approved</span><b>9 (75%)</b></li><li><i className="pending"/><span>Pending</span><b>2 (17%)</b></li><li><i className="rejected"/><span>Rejected</span><b>1 (8%)</b></li></ul></div>
    </Card>,
    overview: <Card title="Recent Activity" className="supplier-activity-card"><div className="supplier-activity-list">{activity.map(([title, state, detail, time, tone]) => <article key={title}><i className={`supplier-activity-dot ${tone}`} /><div className="supplier-event-description"><div className="supplier-event-heading"><span>{title} <b className={tone}>{state}</b></span><time>{time}</time></div><small className="supplier-event-detail">{detail}</small></div></article>)}</div></Card>,
    users: <Card title="Top Categories"><div className="supplier-category-list">{categories.slice(0, 4).map(([label, value]) => <div key={label}><div><span>{label}</span><b>{value}%</b></div><i><em style={{ width: `${value * 3}%` }} /></i></div>)}</div></Card>,
    recent: <Card title="Purchase Order Summary"><div className="supplier-order-list">{orders.map(([po, title, amount, state]) => <article key={po}><div><strong>{po}</strong><span>{title}</span></div><div><b>{amount}</b><small className={state === 'Delivered' ? 'delivered' : 'in-progress'}>{state}</small></div></article>)}</div></Card>,
    accounts: <Card title="Performance Overview"><div className="supplier-performance">{[['92%', 'On-time delivery'], ['88%', 'Quality compliance'], ['95%', 'Contract completion']].map(([value, label]) => <div key={label}><span className="supplier-gauge" style={{ '--gauge-value': value } as CSSProperties}><b>{value}</b></span><small>{label}</small></div>)}</div></Card>,
    configuration: <Card title="Supplier Summary"><div className="supplier-summary"><div><LuPackageCheck /><span>Active contracts</span><b>3</b></div><div><LuShoppingCart /><span>Open purchase orders</span><b>1</b></div><div><LuTruck /><span>Completed deliveries</span><b>8</b></div></div></Card>,
  }} />;
}
