import { Fragment, useMemo, useState } from 'react';
import { LuChevronDown, LuClock3, LuPackage, LuSearch, LuTriangleAlert, LuWallet, LuCircleCheck } from 'react-icons/lu';
import { BudgetMetricCard } from '../components/budget-holder/BudgetMetricCard.tsx';
import { PurchaseOrderActionDialogs, type PurchaseOrderDialog, type PurchaseOrderRecord } from '../components/budget-holder/PurchaseOrderActionDialogs.tsx';
import '../styles/budget-holder/purchase-orders.css';

type OrderStatus = 'In Transit' | 'Awaiting Delivery' | 'Delivered' | 'Closed';
type Order = PurchaseOrderRecord & { status: OrderStatus };
const sampleOrders: Order[] = [
  { id: 'PO-1042', supplier: 'Dell Technologies', department: 'IT', status: 'In Transit', amount: 12500, issued: 'Mar 11, 2026', due: 'Mar 18, 2026', request: 'PR-1042', costCentre: 'IT-GPS-2026', available: 38500, attachments: 2 },
  { id: 'PO-1039', supplier: 'Facilities Partners', department: 'Facilities', status: 'Awaiting Delivery', amount: 8750, issued: 'Mar 9, 2026', due: 'Mar 16, 2026', request: 'PR-1039', costCentre: 'FAC-MAINT-2026', available: 18250, attachments: 1 },
  { id: 'PO-1038', supplier: 'SecureNet Systems', department: 'IT', status: 'Delivered', amount: 22300, issued: 'Mar 8, 2026', due: 'Mar 14, 2026', request: 'PR-1038', costCentre: 'IT-GPS-2026', available: 16200, attachments: 3 },
  { id: 'PO-1035', supplier: 'Office Essentials', department: 'Administration', status: 'Closed', amount: 4200, issued: 'Mar 4, 2026', due: 'Mar 10, 2026', request: 'PR-1035', costCentre: 'ADM-OFFICE', available: 9800, attachments: 2 },
];
const tabs = ['All', 'Open', 'Awaiting Delivery', 'Closed'] as const;
const money = (amount: number) => `UGX ${new Intl.NumberFormat('en-UG', { maximumFractionDigits: 0 }).format(amount)}`;

export function BudgetHolderPurchaseOrdersPage() {
  const [tab, setTab] = useState<(typeof tabs)[number]>('All');
  const [query, setQuery] = useState('');
  const [newestFirst, setNewestFirst] = useState(true);
  const [notice, setNotice] = useState('');
  const [dialog, setDialog] = useState<PurchaseOrderDialog>(null);
  const [selectedOrder, setSelectedOrder] = useState<PurchaseOrderRecord | null>(null);
  const orders = useMemo(() => {
    const term = query.trim().toLowerCase();
    return sampleOrders.filter((order) => (tab === 'All' || (tab === 'Open' ? order.status !== 'Closed' : order.status === tab)) && (!term || `${order.id} ${order.supplier} ${order.department} ${order.request}`.toLowerCase().includes(term))).sort((a, b) => newestFirst ? b.id.localeCompare(a.id) : a.id.localeCompare(b.id));
  }, [tab, query, newestFirst]);

  function openOrderDialog(order: Order, nextDialog: Exclude<PurchaseOrderDialog, null>) {
    setSelectedOrder(order);
    setDialog(nextDialog);
  }

  function closeOrderDialog() {
    setDialog(null);
    setSelectedOrder(null);
  }

  return <div className="budget-holder-orders">
    <div className="bho-heading"><div><p className="bh-breadcrumb">Budget Holder / Purchase Orders</p><h1>Purchase Orders</h1><p className="bh-description">Monitor issued orders, delivery progress and budget impact across your department.</p></div><button className="bho-primary" type="button" onClick={() => setNotice('Purchase order creation is managed by Procurement.')}>+ New Purchase Order</button></div>
    <div className="bho-tabs" role="tablist" aria-label="Filter purchase orders by status">{tabs.map((item) => <button key={item} type="button" role="tab" aria-selected={tab === item} className={tab === item ? 'active' : ''} onClick={() => setTab(item)}>{item}{item === 'All' ? ' (24)' : item === 'Open' ? ' (7)' : item === 'Awaiting Delivery' ? ' (4)' : ' (13)'}</button>)}</div>
    <section className="bho-metrics" aria-label="Purchase order and budget summary">
      <BudgetMetricCard label="Open orders" value="7" detail="4 awaiting delivery" icon={LuPackage} tone="blue" />
      <BudgetMetricCard label="Allocated budget" value={money(400000)} detail="Total approved allocation" icon={LuWallet} tone="blue" />
      <BudgetMetricCard label="Committed budget" value={money(245600)} detail="Committed across orders" icon={LuCircleCheck} tone="green" />
      <BudgetMetricCard label="Available budget" value={money(154400)} detail="Allocated less committed" icon={LuWallet} tone="violet" />
      <BudgetMetricCard label="Avg. lead time" value="12 days" detail="From approval to delivery" icon={LuClock3} tone="amber" />
      <BudgetMetricCard label="At risk" value="2 orders" detail="Delivery overdue or budget risk" icon={LuTriangleAlert} tone="amber" />
    </section>
    <div className="bho-controls"><label><LuSearch size={14}/><input aria-label="Search purchase orders" placeholder="Search by order ID, supplier, request ID..." value={query} onChange={(event) => setQuery(event.target.value)}/></label><button type="button" onClick={() => setNewestFirst((value) => !value)}>Sort by: <b>{newestFirst ? 'Newest First' : 'Oldest First'}</b><LuChevronDown size={13}/></button></div>
    <section className="bho-table-wrap" aria-label="Purchase orders"><div className="bho-scroll"><table><thead><tr>{['Order ID', 'Supplier', 'Department', 'Status', 'Amount', 'Issued', 'Due Date', 'Actions'].map((title) => <th key={title}>{title}</th>)}</tr></thead><tbody>{orders.slice(0, 3).map((order) => <Fragment key={order.id}><tr><td className="bho-id">{order.id}</td><td>{order.supplier}</td><td>{order.department}</td><td><span className={`bho-status ${order.status.toLowerCase().replaceAll(' ', '-')}`}>{order.status}</span></td><td className="bho-amount">{money(order.amount)}</td><td>{order.issued}</td><td>{order.due}</td><td><div className="bho-actions"><button type="button" onClick={() => openOrderDialog(order, 'view')}>View Order</button><button type="button" onClick={() => setNotice(`Tracking is unavailable for ${order.id}: no backend linked requisition ID is available.`)}>Track</button><button type="button" onClick={() => openOrderDialog(order, 'message')}>Message</button></div></td></tr><tr className="bho-extra"><td colSpan={8}><span>REQUEST ID <b>{order.request}</b></span><span>COST CENTRE <b>{order.costCentre}</b></span><span>BUDGET AVAILABLE <b className="bho-green">{money(order.available)}</b></span><span>ATTACHMENTS <b>{order.attachments} files</b></span></td></tr></Fragment>)}</tbody></table></div><footer><span>Showing {Math.min(orders.length, 3)} of 24 purchase orders</span><button type="button" onClick={() => setNotice('All purchase orders are shown in this preview.')}>View all 24⌄</button></footer></section>
    <PurchaseOrderActionDialogs order={selectedOrder} dialog={dialog} onClose={closeOrderDialog} />
    {notice && <div className="bho-notice" role="status">{notice}<button type="button" aria-label="Dismiss message" onClick={() => setNotice('')}>×</button></div>}
  </div>;
}
