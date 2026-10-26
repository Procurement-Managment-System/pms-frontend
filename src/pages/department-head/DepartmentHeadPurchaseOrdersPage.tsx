import { useMemo, useState } from 'react';
import {
  LuDownload,
  LuFilter,
  LuInfo,
  LuRefreshCw,
  LuShieldCheck,
  LuX,
} from 'react-icons/lu';
import {
  DepartmentHeadSidebar,
  type DepartmentHeadNavPage,
} from '../../components/layout/DepartmentHeadSidebar.tsx';
import { DepartmentHeadHeader } from '../../components/layout/DepartmentHeadHeader.tsx';
import '../../styles/department-head/createPurchaseRequest.css';
import '../../styles/department-head/purchaseOrders.css';

type OrderStage = 'all' | 'draft' | 'issued' | 'partial' | 'closed';
type PurchaseOrder = {
  code: string;
  description: string;
  supplier: string;
  total: number;
  stage: Exclude<OrderStage, 'all'>;
  lifecycle: string;
  receipt: string;
  exchange: string;
  month: string;
};

const sampleOrders: PurchaseOrder[] = [
  {
    code: 'PO-2602 v2',
    description: 'Network switches • GHP-2602',
    supplier: 'Tech Solutions Ltd',
    total: 8_000_000,
    stage: 'partial',
    lifecycle: 'Approved • accepted',
    receipt: 'Partial receipt',
    exchange: 'SAGE pending',
    month: 'March 2026',
  },
  {
    code: 'PO-2613 v1',
    description: 'Software renewal • GHP-2613',
    supplier: 'Tech Solutions Ltd',
    total: 2_800_000,
    stage: 'draft',
    lifecycle: 'Draft',
    receipt: 'Not applicable',
    exchange: 'Not sent',
    month: 'March 2026',
  },
];

const tabs: { id: OrderStage; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'draft', label: 'Draft / Approval' },
  { id: 'issued', label: 'Issued' },
  { id: 'partial', label: 'Partially received' },
  { id: 'closed', label: 'Closed' },
];

function formatMoney(amount: number) {
  return `UGX ${new Intl.NumberFormat('en-UG').format(amount)}`;
}

export function DepartmentHeadPurchaseOrdersPage({
  dark,
  toggleTheme,
  onNavigate,
}: {
  dark: boolean;
  toggleTheme: () => void;
  onNavigate: (page: DepartmentHeadNavPage) => void;
}) {
  const [stage, setStage] = useState<OrderStage>('all');
  const [query, setQuery] = useState('');
  const [supplier, setSupplier] = useState('All suppliers');
  const [month, setMonth] = useState('March 2026');
  const [showFilters, setShowFilters] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<PurchaseOrder | null>(null);
  const [toast, setToast] = useState('');

  const orders = useMemo(() => {
    const search = query.trim().toLowerCase();
    return sampleOrders.filter((order) => {
      const matchesStage = stage === 'all' || order.stage === stage;
      const matchesSupplier = supplier === 'All suppliers' || order.supplier === supplier;
      const matchesMonth = month === 'All months' || order.month === month;
      const matchesSearch =
        !search || `${order.code} ${order.description} ${order.supplier}`.toLowerCase().includes(search);
      return matchesStage && matchesSupplier && matchesMonth && matchesSearch;
    });
  }, [stage, query, supplier, month]);

  function clearFilters() {
    setStage('all');
    setQuery('');
    setSupplier('All suppliers');
    setMonth('All months');
  }

  function exportCsv() {
    const rows = [
      ['PO / Requisition', 'Supplier', 'Total', 'Lifecycle', 'Receipt', 'SAGE exchange'],
      ...orders.map((order) => [
        `${order.code} ${order.description}`,
        order.supplier,
        formatMoney(order.total),
        order.lifecycle,
        order.receipt,
        order.exchange,
      ]),
    ];
    const csv = rows.map((row) => row.map((value) => `"${value.replaceAll('"', '""')}"`).join(',')).join('\r\n');
    const blobUrl = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = 'greenhill-purchase-orders.csv';
    link.click();
    URL.revokeObjectURL(blobUrl);
    setToast('Filtered purchase orders exported.');
  }

  return (
    <div className={`purchase-screen department-head-screen grid min-h-screen w-full grid-cols-[208px_minmax(0,1fr)] bg-[var(--purchase-canvas)] font-sans text-xs text-[var(--purchase-ink)] ${dark ? 'theme-dark' : 'theme-light'} dh-orders-screen`}>
      <DepartmentHeadSidebar
        activePage="purchase-orders"
        dark={dark}
        toggleTheme={toggleTheme}
        approvalCount={8}
        profileRole="Budget Holder"
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
        onNavigate={(page) => {
          setMobileNavOpen(false);
          onNavigate(page);
        }}
      />
      <div className="purchase-content min-w-0">
        <DepartmentHeadHeader
          searchPlaceholder="Search by name, request ID, supplier..."
          searchValue={query}
          onSearch={setQuery}
          onOpenMenu={() => setMobileNavOpen((open) => !open)}
          onNotice={setToast}
          onOpenProfile={() => setToast('Profile settings are not available from this preview.')}
        />
        <main className="purchase-main dh-orders-main mx-auto flex w-full max-w-[1400px] min-w-0 flex-col gap-3 overflow-y-auto px-3 py-4 lg:px-6">
          <div className="dh-orders-heading">
            <div>
              <p className="department-head-breadcrumb">Department Head / Purchase Orders</p>
              <h1>Purchase Orders</h1>
              <p>Information Technology department · Versioned orders, delivery and finance exchange</p>
            </div>
            <button className="purchase-button purchase-button-outline" type="button" onClick={exportCsv}>
              <LuDownload size={14} aria-hidden="true" /> Export list
            </button>
          </div>

          <section className="dh-orders-monitoring" aria-label="Monitoring access">
            <LuShieldCheck size={17} aria-hidden="true" />
            <div><strong>Monitoring access</strong><p>Order creation and version amendments belong to Procurement. Assigned approvals remain available through your Approvals queue.</p></div>
          </section>

          <div className="dh-orders-tabs" role="tablist" aria-label="Filter purchase orders by status">
            {tabs.map((tab) => (
              <button key={tab.id} type="button" role="tab" aria-selected={stage === tab.id} className={stage === tab.id ? 'is-active' : ''} onClick={() => setStage(tab.id)}>
                {tab.label}{tab.id === 'all' ? ` (${sampleOrders.length})` : ''}
              </button>
            ))}
          </div>

          <div className="dh-orders-filterbar">
            <label className="dh-orders-search"><span className="sr-only">Search purchase orders</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search PO number, supplier or linked requisition..." /></label>
            <label className="sr-only" htmlFor="dh-order-supplier">Supplier</label>
            <select id="dh-order-supplier" value={supplier} onChange={(event) => setSupplier(event.target.value)}><option>All suppliers</option><option>Tech Solutions Ltd</option></select>
            <label className="sr-only" htmlFor="dh-order-month">Month</label>
            <select id="dh-order-month" value={month} onChange={(event) => setMonth(event.target.value)}><option>March 2026</option><option>All months</option></select>
            <button type="button" className={showFilters ? 'is-active' : ''} aria-expanded={showFilters} onClick={() => setShowFilters((open) => !open)}><LuFilter size={14} /> Filter</button>
          </div>
          {showFilters && <div className="dh-orders-extra-filters"><span>Showing current order versions</span><button type="button" onClick={clearFilters}>Clear all filters</button></div>}

          <section className="dh-orders-table-wrap" aria-label="Purchase orders">
            <div className="dh-orders-table-scroll"><table className="dh-orders-table">
              <thead><tr><th>PO / Requisition</th><th>Supplier</th><th>Total</th><th>Lifecycle</th><th>Receipt</th><th>SAGE exchange</th><th>Action</th></tr></thead>
              <tbody>{orders.length ? orders.map((order) => <tr key={order.code}>
                <td><strong>{order.code}</strong><span>{order.description}</span></td><td>{order.supplier}</td><td>{formatMoney(order.total)}</td><td>{order.lifecycle}</td><td>{order.receipt}</td><td>{order.exchange}</td><td><button className="dh-orders-link" type="button" onClick={() => setSelectedOrder(order)}>View PO</button></td>
              </tr>) : <tr><td className="dh-orders-empty" colSpan={7}>No purchase orders match these filters.</td></tr>}</tbody>
            </table></div>
            <div className="dh-orders-pagination"><span>Showing {orders.length} purchase {orders.length === 1 ? 'order' : 'orders'} • current versions</span><span><button type="button" disabled>Previous</button><b>1</b><button type="button" disabled>Next</button></span></div>
          </section>

          <div className="dh-orders-panels">
            <section className="dh-orders-panel"><h2>Delivery evidence</h2><dl><dt>PO-2602 v2</dt><dd><strong>2 of 4 switches accepted; 1 damaged, 1 outstanding</strong></dd></dl><p>Inspection checklist, damage photos and the GRN are recorded by Store Manager. Procurement can view but not alter receipt evidence.</p><button type="button" className="dh-orders-outline-button" onClick={() => setSelectedOrder(sampleOrders[0])}>Open fulfilment detail</button></section>
            <section className="dh-orders-panel"><h2><LuRefreshCw size={14} aria-hidden="true" /> Versions and exchange state</h2><p>PO-2602 v1 was superseded after an authorized specification amendment. Version 2 carries its own approval and supplier acceptance record.</p><dl><dt>Pending</dt><dd>Exchange sent; confirmation not yet received</dd><dt>Confirmed / Failed</dt><dd>SAGE reference retained / error logged for retry</dd></dl></section>
          </div>
          <footer className="dh-orders-footer">GreenHill PMS · Purchase Orders <span>Access is limited by your assigned role and permissions.</span></footer>
        </main>
      </div>

      {toast && <div className="dh-orders-toast" role="status"><LuInfo size={15} />{toast}<button type="button" aria-label="Dismiss message" onClick={() => setToast('')}><LuX size={14} /></button></div>}
      {selectedOrder && <div className="dh-orders-modal-backdrop" onClick={() => setSelectedOrder(null)} role="presentation"><section className="dh-orders-modal" role="dialog" aria-modal="true" aria-labelledby="dh-order-modal-title" onClick={(event) => event.stopPropagation()}><button type="button" className="dh-orders-modal-close" aria-label="Close details" onClick={() => setSelectedOrder(null)}><LuX size={18} /></button><p className="department-head-breadcrumb">Purchase order details</p><h2 id="dh-order-modal-title">{selectedOrder.code}</h2><p>{selectedOrder.description}</p><dl><dt>Supplier</dt><dd>{selectedOrder.supplier}</dd><dt>Total</dt><dd>{formatMoney(selectedOrder.total)}</dd><dt>Lifecycle</dt><dd>{selectedOrder.lifecycle}</dd><dt>Receipt</dt><dd>{selectedOrder.receipt}</dd><dt>SAGE exchange</dt><dd>{selectedOrder.exchange}</dd></dl></section></div>}
    </div>
  );
}
