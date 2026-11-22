import { useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { LuCalendarDays, LuCheck, LuChevronDown, LuCoins, LuEye, LuFileText, LuPlus, LuRefreshCw, LuSearch, LuSend, LuX, LuEllipsis } from 'react-icons/lu';
import '../styles/supplierInvoicesPayments.css';

type InvoiceStatus = 'Pending Review' | 'Sent' | 'Processing' | 'Paid';
type Invoice = { id: string; po: string; campus: string; amount: number; invoiceDate: string; dueDate: string; status: InvoiceStatus };

const initialInvoices: Invoice[] = [
  { id: 'INV-2026-018', po: 'PO-0458', campus: 'GreenHill Secondary', amount: 12500000, invoiceDate: '20 Nov 2026', dueDate: '04 Dec 2026', status: 'Pending Review' },
  { id: 'INV-2026-017', po: 'PO-0461', campus: 'GreenHill Primary', amount: 7800000, invoiceDate: '19 Nov 2026', dueDate: '03 Dec 2026', status: 'Sent' },
  { id: 'INV-2026-016', po: 'PO-0460', campus: 'GreenHill Secondary', amount: 4250000, invoiceDate: '18 Nov 2026', dueDate: '02 Dec 2026', status: 'Processing' },
  { id: 'INV-2026-015', po: 'PO-0457', campus: 'GreenHill Head Office', amount: 36000000, invoiceDate: '17 Nov 2026', dueDate: '01 Dec 2026', status: 'Paid' },
  { id: 'INV-2026-014', po: 'PO-0455', campus: 'GreenHill Junior High', amount: 5800000, invoiceDate: '16 Nov 2026', dueDate: '30 Nov 2026', status: 'Paid' },
  { id: 'INV-2026-013', po: 'PO-0453', campus: 'GreenHill Primary', amount: 6100000, invoiceDate: '14 Nov 2026', dueDate: '28 Nov 2026', status: 'Pending Review' },
  { id: 'INV-2026-012', po: 'PO-0451', campus: 'GreenHill Secondary', amount: 8500000, invoiceDate: '12 Nov 2026', dueDate: '26 Nov 2026', status: 'Processing' },
  { id: 'INV-2026-011', po: 'PO-0449', campus: 'GreenHill Primary', amount: 11500000, invoiceDate: '10 Nov 2026', dueDate: '24 Nov 2026', status: 'Paid' },
  { id: 'INV-2026-010', po: 'PO-0447', campus: 'GreenHill Head Office', amount: 9250000, invoiceDate: '08 Nov 2026', dueDate: '22 Nov 2026', status: 'Sent' },
  { id: 'INV-2026-009', po: 'PO-0445', campus: 'GreenHill Secondary', amount: 13200000, invoiceDate: '06 Nov 2026', dueDate: '20 Nov 2026', status: 'Paid' },
  { id: 'INV-2026-008', po: 'PO-0442', campus: 'GreenHill Primary', amount: 4750000, invoiceDate: '04 Nov 2026', dueDate: '18 Nov 2026', status: 'Paid' },
  { id: 'INV-2026-007', po: 'PO-0440', campus: 'GreenHill Secondary', amount: 10100000, invoiceDate: '02 Nov 2026', dueDate: '16 Nov 2026', status: 'Processing' },
  { id: 'INV-2026-006', po: 'PO-0438', campus: 'GreenHill Junior High', amount: 6700000, invoiceDate: '30 Oct 2026', dueDate: '13 Nov 2026', status: 'Paid' },
  { id: 'INV-2026-005', po: 'PO-0436', campus: 'GreenHill Primary', amount: 8300000, invoiceDate: '28 Oct 2026', dueDate: '11 Nov 2026', status: 'Paid' },
  { id: 'INV-2026-004', po: 'PO-0433', campus: 'GreenHill Secondary', amount: 12800000, invoiceDate: '26 Oct 2026', dueDate: '09 Nov 2026', status: 'Paid' },
  { id: 'INV-2026-003', po: 'PO-0430', campus: 'GreenHill Head Office', amount: 5400000, invoiceDate: '24 Oct 2026', dueDate: '07 Nov 2026', status: 'Paid' },
  { id: 'INV-2026-002', po: 'PO-0428', campus: 'GreenHill Primary', amount: 7100000, invoiceDate: '22 Oct 2026', dueDate: '05 Nov 2026', status: 'Paid' },
  { id: 'INV-2026-001', po: 'PO-0425', campus: 'GreenHill Secondary', amount: 9800000, invoiceDate: '20 Oct 2026', dueDate: '03 Nov 2026', status: 'Paid' },
];

const money = (amount: number) => `UGX ${amount.toLocaleString('en-US')}`;

function InvoiceDialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return <div className="supplier-invoice-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section className="supplier-invoice-dialog" role="dialog" aria-modal="true" aria-label={title}><header><h2>{title}</h2><button type="button" aria-label="Close" onClick={onClose}><LuX/></button></header>{children}</section></div>;
}

export function SupplierInvoicesPaymentsPage() {
  const [invoices, setInvoices] = useState(initialInvoices);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('All Statuses');
  const [poFilter, setPoFilter] = useState('Purchase Order');
  const [period, setPeriod] = useState('Invoice Date');
  const [dueFilter, setDueFilter] = useState('Due Date');
  const [page, setPage] = useState(1);
  const [dialog, setDialog] = useState<'create' | 'send' | 'view' | 'update' | null>(null);
  const [activeInvoice, setActiveInvoice] = useState<Invoice | null>(null);
  const [menuId, setMenuId] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const filtered = useMemo(() => invoices.filter((invoice) => {
    const query = `${invoice.id} ${invoice.po} ${invoice.campus}`.toLowerCase();
    return (!search || query.includes(search.toLowerCase())) && (status === 'All Statuses' || invoice.status === status) && (poFilter === 'Purchase Order' || invoice.po === poFilter);
  }), [invoices, search, status, poFilter]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / 8));
  const pageRows = filtered.slice((page - 1) * 8, page * 8);
  function reset() { setSearch(''); setStatus('All Statuses'); setPoFilter('Purchase Order'); setPeriod('Invoice Date'); setDueFilter('Due Date'); setPage(1); }
  function createInvoice(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const invoice: Invoice = { id: `INV-2026-${String(invoices.length + 1).padStart(3, '0')}`, po: String(form.get('po')), campus: String(form.get('campus')), amount: Number(form.get('amount')), invoiceDate: '22 Nov 2026', dueDate: String(form.get('dueDate')), status: 'Pending Review' };
    setInvoices((rows) => [invoice, ...rows]); setPage(1); setDialog(null); setNotice('Invoice saved in this local preview. It was not sent to GreenHill Schools.');
  }
  function updateInvoice(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!activeInvoice) return;
    const form = new FormData(event.currentTarget);
    const updated = { ...activeInvoice, po: String(form.get('po')), campus: String(form.get('campus')), amount: Number(form.get('amount')), dueDate: String(form.get('dueDate')) };
    setInvoices((rows) => rows.map((invoice) => invoice.id === updated.id ? updated : invoice)); setActiveInvoice(updated); setDialog('view'); setNotice('Invoice updated in this local preview only.');
  }
  const statusOptions = ['All Statuses', 'Pending Review', 'Sent', 'Processing', 'Paid'];
  return <main className="supplier-invoices-page">
    <header className="supplier-invoices-heading"><div><h1>Supplier Invoices &amp; Payments</h1><p>Create, send and track your invoices and payments with GreenHill Schools.</p></div><div><button className="supplier-invoice-create" type="button" onClick={() => setDialog('create')}><LuPlus/>Create Invoice</button><button className="supplier-invoice-send" type="button" onClick={() => setDialog('send')}><LuSend/>Send Invoice</button></div></header>
    {notice && <div className="supplier-invoice-notice" role="status">{notice}<button type="button" aria-label="Dismiss" onClick={() => setNotice('')}><LuX/></button></div>}
    <section className="supplier-invoice-stats" aria-label="Invoice summary"><article className="blue"><i><LuFileText/></i><div><small>Total Invoices</small><strong>{18 + Math.max(0, invoices.length - initialInvoices.length)}</strong><span>This financial year</span></div></article><article className="amber"><i><LuCalendarDays/></i><div><small>Pending Invoices</small><strong>5</strong><span>Awaiting review / processing</span></div></article><article className="green"><i><LuCheck/></i><div><small>Paid Invoices</small><strong>11</strong><span>Successfully paid</span></div></article><article className="value"><i><LuCoins/></i><div><small>Total Invoice Value</small><strong>UGX 214,650,000</strong><span>Across all invoices</span></div></article></section>
    <section className="supplier-invoice-table-card"><div className="supplier-invoice-filters"><label className="supplier-invoice-search"><LuSearch/><input aria-label="Search invoices" placeholder="Search by invoice no., PO no. or reference..." value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }}/></label><label><select aria-label="Filter by status" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>{statusOptions.map((item) => <option key={item}>{item}</option>)}</select><LuChevronDown/></label><label><LuCalendarDays/><select aria-label="Invoice date filter" value={period} onChange={(event) => setPeriod(event.target.value)}><option>Invoice Date</option><option>Last 30 days</option><option>This financial year</option></select><LuChevronDown/></label><label><LuCalendarDays/><select aria-label="Due date filter" value={dueFilter} onChange={(event) => setDueFilter(event.target.value)}><option>Due Date</option><option>Due this week</option><option>Overdue</option></select><LuChevronDown/></label><label><select aria-label="Filter by purchase order" value={poFilter} onChange={(event) => { setPoFilter(event.target.value); setPage(1); }}><option>Purchase Order</option>{[...new Set(invoices.map((invoice) => invoice.po))].map((po) => <option key={po}>{po}</option>)}</select><LuChevronDown/></label><button className="supplier-invoice-reset" type="button" onClick={reset}><LuRefreshCw/>Reset</button></div>
      <div className="supplier-invoice-scroll"><table className="supplier-invoice-table"><thead><tr><th><input type="checkbox" aria-label="Select all invoices"/></th>{['Invoice No.','Purchase Order (PO)','School / Campus','Amount (UGX)','Invoice Date','Due Date','Status','Actions'].map((heading) => <th key={heading}>{heading}</th>)}</tr></thead><tbody>{pageRows.map((invoice) => <tr key={invoice.id}><td><input type="checkbox" aria-label={`Select ${invoice.id}`}/></td><td className="supplier-invoice-id">{invoice.id}</td><td>{invoice.po}</td><td>{invoice.campus}</td><td className="supplier-invoice-amount">{invoice.amount.toLocaleString('en-US')}</td><td>{invoice.invoiceDate}</td><td>{invoice.dueDate}</td><td><span className={`supplier-invoice-status ${invoice.status.toLowerCase().replaceAll(' ', '-')}`}>{invoice.status}</span></td><td className="supplier-invoice-actions"><button type="button" aria-label={`View ${invoice.id}`} onClick={() => { setActiveInvoice(invoice); setDialog('view'); }}><LuEye/></button><button type="button" aria-label={`More actions for ${invoice.id}`} aria-expanded={menuId === invoice.id} onClick={() => setMenuId(menuId === invoice.id ? null : invoice.id)}><LuEllipsis/></button>{menuId === invoice.id && <div className="supplier-invoice-row-menu"><button type="button" onClick={() => { setActiveInvoice(invoice); setDialog('view'); setMenuId(null); }}>View</button><button type="button" onClick={() => { setActiveInvoice(invoice); setDialog('update'); setMenuId(null); }}>Update</button></div>}</td></tr>)}</tbody></table>{pageRows.length === 0 && <p className="supplier-invoice-empty">No invoices match the selected filters.</p>}</div>
      <footer className="supplier-invoice-pagination"><span>Showing {filtered.length ? (page - 1) * 8 + 1 : 0}–{Math.min(page * 8, filtered.length)} of {filtered.length === invoices.length ? 18 : filtered.length} invoices</span><div><label><select aria-label="Invoices per page"><option>10 per page</option></select><LuChevronDown/></label><button aria-label="Previous page" type="button" disabled={page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}>‹</button><button className="active" type="button" aria-current="page">{page}</button>{pageCount > 1 && <button type="button" onClick={() => setPage(Math.min(pageCount, page + 1))}>{Math.min(pageCount, page + 1)}</button>}<button aria-label="Next page" type="button" disabled={page >= pageCount} onClick={() => setPage((value) => Math.min(pageCount, value + 1))}>›</button></div></footer>
    </section>
    {dialog === 'create' && <InvoiceDialog title="Create Invoice" onClose={() => setDialog(null)}><form className="supplier-invoice-form" onSubmit={createInvoice}><label>Purchase Order<input name="po" required placeholder="e.g. PO-0462"/></label><label>School / Campus<input name="campus" required placeholder="Enter school or campus"/></label><label>Invoice amount (UGX)<input name="amount" type="number" min="1" required placeholder="Enter amount"/></label><label>Due date<input name="dueDate" type="text" required placeholder="e.g. 06 Dec 2026"/></label><p>Saved in this browser only. This demo does not send invoices or connect to the backend.</p><footer><button type="button" onClick={() => setDialog(null)}>Cancel</button><button className="primary" type="submit">Save Invoice</button></footer></form></InvoiceDialog>}
    {dialog === 'send' && <InvoiceDialog title="Send Invoice" onClose={() => setDialog(null)}><div className="supplier-invoice-form"><p>Select an invoice to prepare a local send preview.</p><label>Invoice<select value={activeInvoice?.id ?? ''} onChange={(event) => setActiveInvoice(invoices.find((invoice) => invoice.id === event.target.value) ?? null)}><option value="">Select invoice</option>{invoices.filter((invoice) => invoice.status === 'Pending Review').map((invoice) => <option key={invoice.id} value={invoice.id}>{invoice.id} · {money(invoice.amount)}</option>)}</select></label><p>Sending is not connected. No email or invoice will be transmitted.</p><footer><button type="button" onClick={() => setDialog(null)}>Close</button><button className="primary" type="button" onClick={() => { if (activeInvoice) { setInvoices((rows) => rows.map((invoice) => invoice.id === activeInvoice.id ? { ...invoice, status: 'Sent' } : invoice)); setDialog(null); setNotice('Local preview marked as Sent. Nothing was transmitted.'); } }}>Mark as Sent</button></footer></div></InvoiceDialog>}
    {dialog === 'view' && activeInvoice && <InvoiceDialog title={activeInvoice.id} onClose={() => setDialog(null)}><div className="supplier-invoice-detail"><p><span>Purchase order</span><strong>{activeInvoice.po}</strong></p><p><span>School / Campus</span><strong>{activeInvoice.campus}</strong></p><p><span>Invoice amount</span><strong>{money(activeInvoice.amount)}</strong></p><p><span>Invoice date</span><strong>{activeInvoice.invoiceDate}</strong></p><p><span>Due date</span><strong>{activeInvoice.dueDate}</strong></p><p><span>Status</span><strong>{activeInvoice.status}</strong></p><footer><button type="button" onClick={() => setDialog('update')}>Update</button><button className="primary" type="button" onClick={() => setDialog(null)}>Close</button></footer></div></InvoiceDialog>}
    {dialog === 'update' && activeInvoice && <InvoiceDialog title={`Update ${activeInvoice.id}`} onClose={() => setDialog(null)}><form className="supplier-invoice-form" onSubmit={updateInvoice}><label>Purchase Order<input name="po" defaultValue={activeInvoice.po} required/></label><label>School / Campus<input name="campus" defaultValue={activeInvoice.campus} required/></label><label>Invoice amount (UGX)<input name="amount" type="number" min="1" defaultValue={activeInvoice.amount} required/></label><label>Due date<input name="dueDate" defaultValue={activeInvoice.dueDate} required/></label><footer><button type="button" onClick={() => setDialog(null)}>Cancel</button><button className="primary" type="submit">Save Update</button></footer></form></InvoiceDialog>}
  </main>;
}
