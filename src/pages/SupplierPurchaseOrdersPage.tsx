import { useMemo, useState } from 'react';
import { LuCheck, LuDownload, LuFileText, LuMessageSquare, LuTruck, LuArrowLeft } from 'react-icons/lu';
import { formatMoney } from '../lib/format/index.ts';
import { DashboardPanel } from '../components/dashboard/index.ts';
import { DataTable } from '../components/data/index.ts';
import { StatusBadge } from '../components/status/StatusBadge.tsx';
import { Button } from '../design-system/ui/index.ts';
import { purchaseOrderStatus } from '../lib/status/index.ts';

type OrderStatus = 'In Progress' | 'Delivered';
type OrderItem = { description: string; quantity: number; unitPrice: number; delivery: 'Delivered' | 'Pending' };
type SupplierOrder = {
  number: string; rfq: string; value: number; issued: string; expected: string; status: OrderStatus;
  supplier: string; award: string; location: string; requested: string; accepted?: boolean; items: OrderItem[];
};

const initialOrders: SupplierOrder[] = [
  { number: 'PO-2026-0312', rfq: 'RFQ-2026-008', value: 22_000_000, issued: '22 Sep 2026', expected: '15 Oct 2026', status: 'In Progress', supplier: 'Eltra group Ltd', award: 'AWD-2026-008', location: 'Buwate Campus', requested: '15 Oct 2026', items: [
    { description: 'Executive Oak Desks', quantity: 30, unitPrice: 350_000, delivery: 'Delivered' },
    { description: 'Ergonomic Mesh Chairs', quantity: 30, unitPrice: 250_000, delivery: 'Delivered' },
    { description: 'Mobile Whiteboards', quantity: 10, unitPrice: 200_000, delivery: 'Pending' },
    { description: 'Storage Cabinets', quantity: 10, unitPrice: 200_000, delivery: 'Pending' },
  ] },
  { number: 'PO-2026-0285', rfq: 'RFQ-2026-003', value: 15_500_000, issued: '08 Sep 2026', expected: '30 Sep 2026', status: 'Delivered', supplier: 'Eltra group Ltd', award: 'AWD-2026-003', location: 'Buwate Campus', requested: '30 Sep 2026', items: [
    { description: 'Network Switches', quantity: 10, unitPrice: 950_000, delivery: 'Delivered' },
    { description: 'Wireless Access Points', quantity: 10, unitPrice: 600_000, delivery: 'Delivered' },
  ] },
];

export function SupplierPurchaseOrdersPage() {
  const [orders, setOrders] = useState(initialOrders);
  const [selectedNumber, setSelectedNumber] = useState(initialOrders[0].number);
  const [filter, setFilter] = useState<'All Purchase Orders' | 'In Progress' | 'Delivered'>('All Purchase Orders');
  const [notice, setNotice] = useState('');
  const [documentOpen, setDocumentOpen] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const selected = orders.find((order) => order.number === selectedNumber) ?? orders[0];
  const visibleOrders = useMemo(() => orders.filter((order) => filter === 'All Purchase Orders' || order.status === filter), [orders, filter]);
  const confirmCount = orders.filter((order) => order.status === 'In Progress').length;

  function acceptOrder() {
    if (!selected) return;
    setOrders((items) => items.map((order) => order.number === selected.number ? { ...order, accepted: true } : order));
    setNotice(`${selected.number} accepted. Delivery coordination can now continue.`);
  }

  function downloadSummary() {
    if (!selected) return;
    const summary = [
      `Purchase Order: ${selected.number}`,
      `RFQ: ${selected.rfq}`,
      `Supplier: ${selected.supplier}`,
      `Issue date: ${selected.issued}`,
      `Delivery location: ${selected.location}`,
      `PO value: ${formatMoney(selected.value)}`,
      '',
      'Items:',
      ...selected.items.map((item) => `${item.description} | ${item.quantity} | ${formatMoney(item.unitPrice)} | ${formatMoney(item.quantity * item.unitPrice)} | ${item.delivery}`),
    ].join('\n');
    const url = URL.createObjectURL(new Blob([summary], { type: 'text/plain;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${selected.number}-summary.txt`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return <section className={`supplier-po-page ${detailOpen ? 'supplier-po-page-detail-open' : ''}`} aria-label="Supplier purchase orders">
    {!detailOpen && <><h1 className="supplier-po-page-heading">Purchase Orders</h1><div className="supplier-po-tabs" role="tablist" aria-label="Filter purchase orders">
      {(['All Purchase Orders', 'In Progress', 'Delivered'] as const).map((tab) => <button key={tab} type="button" role="tab" aria-selected={filter === tab} className={filter === tab ? 'active' : ''} onClick={() => { setFilter(tab); const firstVisible = orders.find((order) => tab === 'All Purchase Orders' || order.status === tab); if (firstVisible) setSelectedNumber(firstVisible.number); }}>{tab}</button>)}
    </div>
    {notice && <div className="supplier-po-notice" role="status">{notice}<button type="button" onClick={() => setNotice('')} aria-label="Dismiss">×</button></div>}
    <DashboardPanel title="Issued Purchase Orders (PO)" action={<span className="text-xs text-muted">{confirmCount} Pending Delivery Confirms</span>}>
      <DataTable
        label="Issued purchase orders"
        framed={false}
        rows={visibleOrders}
        rowKey={(order) => order.number}
        activeRow={{ activeKey: selectedNumber, onActivate: (order) => setSelectedNumber(order.number) }}
        empty={{ title: 'No purchase orders in this category.' }}
        columns={[
          { key: 'number', header: 'PO Number', className: 'font-semibold', cell: (order) => order.number },
          { key: 'rfq', header: 'RFQ Number', cell: (order) => order.rfq },
          { key: 'value', header: 'PO Contract Value', align: 'end', cell: (order) => formatMoney(order.value) },
          { key: 'issued', header: 'Issue Date', className: 'whitespace-nowrap', cell: (order) => order.issued },
          { key: 'expected', header: 'Expected Delivery', className: 'whitespace-nowrap', cell: (order) => order.expected },
          { key: 'status', header: 'Status', cell: (order) => <StatusBadge status={purchaseOrderStatus(order.status)} className="role-status-pill" /> },
          { key: 'action', header: 'Action', cell: (order) => <Button size="sm" variant="outline" onClick={(event) => { event.stopPropagation(); setSelectedNumber(order.number); setDetailOpen(true); }}>View PO</Button> },
        ]}
      />
    </DashboardPanel></>}
    {selected && detailOpen && <>
      <button type="button" className="supplier-po-back" onClick={() => setDetailOpen(false)}><LuArrowLeft size={12}/>Back to purchase orders</button>
      <div className="supplier-po-detail-title"><div><h2>{selected.number}</h2><p>Purchase Order Detail</p></div><span className={`supplier-po-status ${selected.status === 'Delivered' ? 'delivered' : 'in-progress'}`}>{selected.status}</span></div>
      <section className="supplier-po-overview" aria-label="Purchase order summary">{[['Supplier', selected.supplier], ['Award Ref', selected.award], ['Issue Date', selected.issued], ['Delivery Location', selected.location], ['Required Date', selected.requested], ['PO Value', formatMoney(selected.value)]].map(([label, value]) => <div key={label}><small>{label}</small><strong>{value}</strong></div>)}</section>
      <div className="supplier-po-detail-grid">
        <div className="supplier-po-main-column">
          <section className="supplier-po-items-card"><h3>Items</h3><div className="supplier-po-table-scroll"><table><thead><tr>{['Item Description','Qty','Unit Price','Total','Delivery Status'].map((heading) => <th key={heading}>{heading}</th>)}</tr></thead><tbody>{selected.items.map((item) => <tr key={item.description}><td>{item.description}</td><td>{item.quantity}</td><td>{formatMoney(item.unitPrice)}</td><td>{formatMoney(item.quantity * item.unitPrice)}</td><td><span className={`supplier-po-status ${item.delivery === 'Delivered' ? 'delivered' : 'in-progress'}`}>{item.delivery}</span></td></tr>)}</tbody></table></div></section>
          <section className="supplier-po-documents"><h3><LuFileText size={12}/>Purchase order documents</h3><div><button type="button" onClick={downloadSummary}><LuDownload size={10}/>Download PO Summary</button><button type="button" onClick={() => setDocumentOpen(true)}><LuFileText size={10}/>View System Document</button></div></section>
        </div>
        <section className="supplier-po-tracking"><h3><LuTruck size={12}/>Delivery &amp; Tracking</h3><ol>{[
          ['PO Issued', selected.issued, 'complete'], [selected.accepted ? 'Supplier Accepted' : 'Supplier Acceptance Pending', selected.accepted ? '23 Sep 2026' : 'Awaiting your confirmation', selected.accepted ? 'complete' : 'current'], ['Delivery Scheduled', '25 Sep 2026', 'complete'], ['Delivery 1 Completed', '28 Sep 2026 (Desks & Chairs)', 'complete'], [selected.status === 'Delivered' ? 'Delivery 2 Completed' : 'Delivery 2 Pending', selected.status === 'Delivered' ? 'All items received' : 'Current (Whiteboards & Cabinets)', selected.status === 'Delivered' ? 'complete' : 'current'], ['Goods Received', selected.status === 'Delivered' ? 'Delivery confirmed' : 'Awaiting Arrival', selected.status === 'Delivered' ? 'complete' : 'upcoming'], ['Acceptance', 'Awaiting Verification', 'upcoming'],
        ].map(([title, detail, state]) => <li key={title} className={state}><span className="supplier-po-timeline-dot"/><div><strong>{title}</strong><small>{detail}</small></div></li>)}</ol></section>
      </div>
      <footer className="supplier-po-actions"><button type="button" onClick={() => setNotice('Contact Procurement Officer is available when messaging is connected.')}><LuMessageSquare size={11}/>Contact Procurement Officer</button><button type="button" onClick={acceptOrder} disabled={selected.accepted}><LuCheck size={11}/>{selected.accepted ? 'Purchase Order Accepted' : 'Accept Purchase Order'}</button></footer>
    </>}
    {documentOpen && <div className="supplier-po-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setDocumentOpen(false); }}><section className="supplier-po-modal" role="dialog" aria-modal="true" aria-labelledby="supplier-po-document-title"><button type="button" aria-label="Close" onClick={() => setDocumentOpen(false)}>×</button><h2 id="supplier-po-document-title">Purchase order document</h2><p>{selected.number} · {selected.rfq}</p><p>Supplier: {selected.supplier}</p><p>PO value: {formatMoney(selected.value)}</p><p className="supplier-po-preview-note">System document preview · sample data</p></section></div>}
  </section>;
}

