import { useMemo, useState } from 'react';
import {
  LuDownload,
  LuFilter,
  LuInfo,
  LuRefreshCw,
  LuSearch,
  LuShieldCheck,
  LuX,
} from 'react-icons/lu';
import {
  DepartmentHeadSidebar,
  type DepartmentHeadNavPage,
} from '../../components/layout/DepartmentHeadSidebar.tsx';
import { DepartmentHeadHeader } from '../../components/layout/DepartmentHeadHeader.tsx';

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

const surfaceClass = 'rounded-lg border border-line bg-panel text-content';
const controlClass = 'h-9 min-w-0 rounded-md border border-line bg-panel px-3 text-xs text-content placeholder:text-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';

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
    const csv = rows
      .map((row) => row.map((value) => `"${value.replaceAll('"', '""')}"`).join(','))
      .join('\r\n');
    const blobUrl = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = 'greenhill-purchase-orders.csv';
    link.click();
    URL.revokeObjectURL(blobUrl);
    setToast('Filtered purchase orders exported.');
  }

  return (
    <div
      className={`department-head-screen grid h-screen min-h-0 w-full grid-cols-[200px_minmax(0,1fr)] overflow-hidden bg-surface font-sans text-xs text-content max-[760px]:grid-cols-1 ${dark ? 'theme-dark dark' : 'theme-light'}`}
    >
      <DepartmentHeadSidebar
        activePage="purchase-orders"
        dark={dark}
        toggleTheme={toggleTheme}
        approvalCount={8}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
        onNavigate={(page) => {
          setMobileNavOpen(false);
          onNavigate(page);
        }}
      />
      <div className="grid h-full min-h-0 min-w-0 grid-rows-[56px_minmax(0,1fr)] overflow-hidden bg-surface">
        <DepartmentHeadHeader
          searchPlaceholder="Search by name, request ID, supplier..."
          searchValue={query}
          onSearch={setQuery}
          onOpenMenu={() => setMobileNavOpen((open) => !open)}
          onNotice={setToast}
          onOpenProfile={() => setToast('Profile settings are not available from this preview.')}
        />

        <main className="mx-auto flex min-h-0 w-full min-w-0 max-w-[1400px] flex-col gap-3 overflow-y-auto overscroll-contain px-3 py-4 lg:px-6">
          <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-end">
            <div className="min-w-0">
              <p className="mb-1 text-[10px] text-muted">Department Head / Purchase Orders</p>
              <h1 className="m-0 text-xl font-bold leading-tight text-content">Purchase Orders</h1>
              <p className="mt-1 text-[11px] text-muted">Information Technology department · Versioned orders, delivery and finance exchange</p>
            </div>
            <button
              className="inline-flex h-9 shrink-0 items-center gap-2 rounded-md border border-line bg-panel px-3 text-xs font-medium text-content hover:bg-table"
              type="button"
              onClick={exportCsv}
            >
              <LuDownload size={14} aria-hidden="true" /> Export list
            </button>
          </div>

          <section className="flex items-start gap-2.5 rounded-lg border border-line bg-[var(--dh-notice-bg)] px-3 py-2.5 text-[var(--dh-notice-text)]" aria-label="Monitoring access">
            <LuShieldCheck className="mt-0.5 shrink-0" size={17} aria-hidden="true" />
            <div className="min-w-0">
              <strong className="block text-xs font-semibold">Monitoring access</strong>
              <p className="mt-0.5 text-[10px] leading-relaxed text-inherit">Order creation and version amendments belong to Procurement. Assigned approvals remain available through your Approvals queue.</p>
            </div>
          </section>

          <div className="flex gap-1.5 overflow-x-auto pb-1" role="tablist" aria-label="Filter purchase orders by status">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={stage === tab.id}
                className={`min-h-8 shrink-0 rounded-full border px-3 text-[10px] font-medium transition-colors ${stage === tab.id ? 'border-[var(--dh-nav-active)] bg-[var(--dh-nav-active)] text-white' : 'border-line bg-panel text-content hover:bg-table'}`}
                onClick={() => setStage(tab.id)}
              >
                {tab.label}{tab.id === 'all' ? ` (${sampleOrders.length})` : ''}
              </button>
            ))}
          </div>

          <div className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto_auto]">
            <label className="relative min-w-0">
              <span className="sr-only">Search purchase orders</span>
              <LuSearch className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" size={14} aria-hidden="true" />
              <input className={`${controlClass} w-full pl-9`} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search PO number, supplier or linked requisition..." />
            </label>
            <label className="sr-only" htmlFor="dh-order-supplier">Supplier</label>
            <select className={controlClass} id="dh-order-supplier" value={supplier} onChange={(event) => setSupplier(event.target.value)}>
              <option>All suppliers</option><option>Tech Solutions Ltd</option>
            </select>
            <label className="sr-only" htmlFor="dh-order-month">Month</label>
            <select className={controlClass} id="dh-order-month" value={month} onChange={(event) => setMonth(event.target.value)}>
              <option>March 2026</option><option>All months</option>
            </select>
            <button className={`${controlClass} inline-flex items-center justify-center gap-1.5 px-3 ${showFilters ? 'border-[var(--dh-nav-active)] text-[var(--dh-nav-active)]' : 'hover:bg-table'}`} type="button" aria-expanded={showFilters} onClick={() => setShowFilters((open) => !open)}>
              <LuFilter size={14} aria-hidden="true" /> Filter
            </button>
          </div>
          {showFilters && (
            <div className="flex items-center justify-between gap-3 text-[10px] text-muted">
              <span>Showing current order versions</span>
              <button className="text-[var(--purchase-green)] hover:underline" type="button" onClick={clearFilters}>Clear all filters</button>
            </div>
          )}

          <section className={`${surfaceClass} min-w-0 overflow-hidden`} aria-label="Purchase orders">
            <div className="min-w-0 overflow-x-auto">
              <table className="w-full min-w-[790px] border-collapse text-left text-[10px]">
                <thead className="bg-table text-[9px] uppercase tracking-wide text-muted">
                  <tr>{['PO / Requisition', 'Supplier', 'Total', 'Lifecycle', 'Receipt', 'SAGE exchange', 'Action'].map((heading) => <th className="px-3 py-2 font-semibold" key={heading}>{heading}</th>)}</tr>
                </thead>
                <tbody>
                  {orders.length ? orders.map((order) => (
                    <tr className="border-t border-line text-content hover:bg-table/70" key={order.code}>
                      <td className="min-w-[160px] px-3 py-2"><strong className="block font-semibold">{order.code}</strong><span className="mt-0.5 block font-medium">{order.description}</span></td>
                      <td className="whitespace-nowrap px-3 py-2">{order.supplier}</td>
                      <td className="whitespace-nowrap px-3 py-2">{formatMoney(order.total)}</td>
                      <td className="whitespace-nowrap px-3 py-2">{order.lifecycle}</td>
                      <td className="whitespace-nowrap px-3 py-2">{order.receipt}</td>
                      <td className="whitespace-nowrap px-3 py-2">{order.exchange}</td>
                      <td className="px-3 py-2"><button className="font-semibold text-[var(--purchase-green)] hover:underline" type="button" onClick={() => setSelectedOrder(order)}>View PO</button></td>
                    </tr>
                  )) : (
                    <tr><td className="px-3 py-10 text-center text-muted" colSpan={7}>No purchase orders match these filters.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
            <div className="flex flex-col items-start justify-between gap-2 border-t border-line bg-table px-3 py-2 text-[10px] text-muted sm:flex-row sm:items-center">
              <span>Showing {orders.length} purchase {orders.length === 1 ? 'order' : 'orders'} · current versions</span>
              <span className="flex items-center gap-3"><button type="button" disabled>Previous</button><b className="font-semibold text-content">1</b><button type="button" disabled>Next</button></span>
            </div>
          </section>

          <div className="grid min-w-0 grid-cols-1 gap-3 md:grid-cols-2">
            <section className={`${surfaceClass} min-w-0 p-3`}>
              <h2 className="mb-2 text-sm font-semibold">Delivery evidence</h2>
              <dl className="grid grid-cols-[minmax(72px,1fr)_2fr] gap-x-3 text-[10px]"><dt className="text-muted">PO-2602 v2</dt><dd className="m-0 font-semibold">2 of 4 switches accepted; 1 damaged, 1 outstanding</dd></dl>
              <p className="mt-2 text-[10px] leading-relaxed text-muted">Inspection checklist, damage photos and the GRN are recorded by Store Manager. Procurement can view but not alter receipt evidence.</p>
              <button className="mt-2 rounded-md border border-line bg-panel px-2.5 py-1.5 text-[10px] font-medium hover:bg-table" type="button" onClick={() => setSelectedOrder(sampleOrders[0])}>Open fulfilment detail</button>
            </section>
            <section className={`${surfaceClass} min-w-0 p-3`}>
              <h2 className="mb-2 flex items-center gap-1.5 text-sm font-semibold"><LuRefreshCw size={14} aria-hidden="true" /> Versions and exchange state</h2>
              <p className="text-[10px] leading-relaxed text-muted">PO-2602 v1 was superseded after an authorized specification amendment. Version 2 carries its own approval and supplier acceptance record.</p>
              <dl className="mt-2 grid grid-cols-[minmax(95px,1fr)_2fr] gap-x-3 gap-y-1.5 text-[10px]"><dt className="text-muted">Pending</dt><dd className="m-0">Exchange sent; confirmation not yet received</dd><dt className="text-muted">Confirmed / Failed</dt><dd className="m-0">SAGE reference retained / error logged for retry</dd></dl>
            </section>
          </div>
          <footer className="flex flex-col justify-between gap-1 pt-1 text-[10px] text-muted sm:flex-row sm:items-center">
            <span>GreenHill PMS · Purchase Orders</span><span>Access is limited by your assigned role and permissions.</span>
          </footer>
        </main>
      </div>

      {toast && (
        <div className="fixed bottom-4 right-4 z-30 flex items-center gap-2 rounded-lg border border-line bg-panel px-3 py-2 text-xs text-content shadow-lg" role="status">
          <LuInfo size={15} aria-hidden="true" />{toast}<button className="ml-1" type="button" aria-label="Dismiss message" onClick={() => setToast('')}><LuX size={14} /></button>
        </div>
      )}
      {selectedOrder && (
        <div className="fixed inset-0 z-40 grid place-items-center bg-black/50 p-4" onClick={() => setSelectedOrder(null)} role="presentation">
          <section className="relative max-h-[85vh] w-full max-w-md overflow-y-auto rounded-xl border border-line bg-panel p-5 text-content shadow-xl" role="dialog" aria-modal="true" aria-labelledby="dh-order-modal-title" onClick={(event) => event.stopPropagation()}>
            <button className="absolute right-3 top-3 rounded p-1 text-muted hover:bg-table" type="button" aria-label="Close details" onClick={() => setSelectedOrder(null)}><LuX size={18} /></button>
            <p className="text-[10px] text-muted">Purchase order details</p><h2 className="mt-1 text-lg font-bold" id="dh-order-modal-title">{selectedOrder.code}</h2><p className="mt-1 text-xs text-muted">{selectedOrder.description}</p>
            <dl className="mt-4 grid grid-cols-[120px_1fr] gap-x-3 gap-y-2 text-xs"><dt className="text-muted">Supplier</dt><dd className="m-0">{selectedOrder.supplier}</dd><dt className="text-muted">Total</dt><dd className="m-0">{formatMoney(selectedOrder.total)}</dd><dt className="text-muted">Lifecycle</dt><dd className="m-0">{selectedOrder.lifecycle}</dd><dt className="text-muted">Receipt</dt><dd className="m-0">{selectedOrder.receipt}</dd><dt className="text-muted">SAGE exchange</dt><dd className="m-0">{selectedOrder.exchange}</dd></dl>
          </section>
        </div>
      )}
    </div>
  );
}
