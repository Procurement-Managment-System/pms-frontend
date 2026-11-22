import { useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { LuCalendarDays, LuCheck, LuChevronDown, LuCoins, LuEye, LuFileText, LuPlus, LuRefreshCw, LuSearch, LuSend, LuX, LuEllipsis } from 'react-icons/lu';
import '../styles/supplierInvoicesPayments.css';

type InvoiceStatus = 'Draft' | 'Pending Review' | 'Sent' | 'Processing' | 'Paid';
type Invoice = { id: string; po: string; campus: string; amount: number; invoiceDate: string; dueDate: string; status: InvoiceStatus; goodsReceivedNote?: string; paymentTerms?: string; attachment?: string; attachmentFile?: File };
type InvoicePurchaseOrder = { number: string; campus: string; goodsReceivedNote: string; paymentTerms: string };

const eligiblePurchaseOrders: InvoicePurchaseOrder[] = [];
const initialInvoices: Invoice[] = [];

const money = (amount: number) => `UGX ${amount.toLocaleString('en-US')}`;
const invoiceDateLabel = (value: string) => value.includes('-') ? new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(`${value}T00:00:00`)) : value || '—';
const parseInvoiceDate = (value: string) => {
  const isoDate = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoDate) return new Date(Number(isoDate[1]), Number(isoDate[2]) - 1, Number(isoDate[3]));
  const displayDate = value.match(/^(\d{1,2}) ([A-Za-z]{3}) (\d{4})$/);
  if (displayDate) return new Date(`${displayDate[1]} ${displayDate[2]} ${displayDate[3]}`);
  return null;
};

function InvoiceDialog({ title, subtitle, onClose, children, className = '' }: { title: string; subtitle?: string; onClose: () => void; children: ReactNode; className?: string }) {
  return <div className="supplier-invoice-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section className={`supplier-invoice-dialog ${className}`} role="dialog" aria-modal="true" aria-label={title}><header><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div><button type="button" aria-label="Close" onClick={onClose}><LuX/></button></header>{children}</section></div>;
}

export function SupplierInvoicesPaymentsPage() {
  const [invoices] = useState(initialInvoices);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('All Statuses');
  const [poFilter, setPoFilter] = useState('Purchase Order');
  const [period, setPeriod] = useState('Invoice Date');
  const [dueFilter, setDueFilter] = useState('Due Date');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [dialog, setDialog] = useState<'create' | 'send' | 'view' | 'update' | null>(null);
  const [activeInvoice, setActiveInvoice] = useState<Invoice | null>(null);
  const [selectedPurchaseOrder, setSelectedPurchaseOrder] = useState<InvoicePurchaseOrder | null>(null);
  const [createAmount, setCreateAmount] = useState('');
  const [createDueDate, setCreateDueDate] = useState('');
  const [createAttachment, setCreateAttachment] = useState<File | null>(null);
  const [menuId, setMenuId] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const filtered = useMemo(() => invoices.filter((invoice) => {
    const query = `${invoice.id} ${invoice.po} ${invoice.campus}`.toLowerCase();
    const invoiceDate = parseInvoiceDate(invoice.invoiceDate);
    const dueDate = parseInvoiceDate(invoice.dueDate);
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const financialYearStart = new Date(today.getFullYear() - (today.getMonth() < 6 ? 1 : 0), 6, 1);
    const withinPeriod = period === 'Invoice Date'
      || (period === 'Last 30 days' && invoiceDate !== null && invoiceDate >= new Date(today.getFullYear(), today.getMonth(), today.getDate() - 30))
      || (period === 'This financial year' && invoiceDate !== null && invoiceDate >= financialYearStart);
    const withinDueFilter = dueFilter === 'Due Date'
      || (dueFilter === 'Due this week' && dueDate !== null && dueDate >= today && dueDate <= new Date(today.getFullYear(), today.getMonth(), today.getDate() + 7))
      || (dueFilter === 'Overdue' && dueDate !== null && dueDate < today && invoice.status !== 'Paid');
    return (!search || query.includes(search.toLowerCase()))
      && (status === 'All Statuses' || invoice.status === status)
      && (poFilter === 'Purchase Order' || invoice.po === poFilter)
      && withinPeriod && withinDueFilter;
  }), [invoices, search, status, poFilter, period, dueFilter]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const pageRows = filtered.slice((page - 1) * pageSize, page * pageSize);
  const nextInvoiceNumber = `INV-2026-${String(invoices.length + 1).padStart(3, '0')}`;
  function reset() { setSearch(''); setStatus('All Statuses'); setPoFilter('Purchase Order'); setPeriod('Invoice Date'); setDueFilter('Due Date'); setPage(1); }
  function openCreateInvoice() {
    setNotice('Invoice creation is unavailable because the backend has no supplier invoice endpoint. No invoice was created.');
  }
  function createInvoice(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    event.preventDefault(); setNotice('Invoice creation is unavailable because the backend has no supplier invoice endpoint. No invoice was created.');
  }
  function updateInvoice(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!activeInvoice) return;
    event.preventDefault(); setNotice('Invoice updates are unavailable because the backend has no supplier invoice endpoint. No changes were saved.');
  }
  const statusOptions = ['All Statuses', 'Draft', 'Pending Review', 'Sent', 'Processing', 'Paid'];
  const paidCount = invoices.filter((invoice) => invoice.status === 'Paid').length;
  const pendingCount = invoices.filter((invoice) => ['Draft', 'Pending Review', 'Sent', 'Processing'].includes(invoice.status)).length;
  const invoiceTotal = invoices.reduce((sum, invoice) => sum + invoice.amount, 0);
  return <main className="supplier-invoices-page">
    <header className="supplier-invoices-heading"><div><h1>Supplier Invoices &amp; Payments</h1><p>Create, send and track your invoices and payments with GreenHill Schools.</p></div><div><button className="supplier-invoice-create" type="button" onClick={openCreateInvoice}><LuPlus/>Create Invoice</button><button className="supplier-invoice-send" type="button" onClick={() => setNotice('Sending invoices is unavailable because the backend has no supplier invoice endpoint.') }><LuSend/>Send Invoice</button></div></header>
    {notice && <div className="supplier-invoice-notice" role="status">{notice}<button type="button" aria-label="Dismiss" onClick={() => setNotice('')}><LuX/></button></div>}
    <p role="status" className="supplier-invoice-api-gap">Live invoice and payment data is unavailable: the backend does not provide supplier invoice endpoints. Invoice actions are not submitted.</p>
    <section className="supplier-invoice-stats" aria-label="Invoice summary"><article className="blue"><i><LuFileText/></i><div><small>Total Invoices</small><strong>{invoices.length}</strong><span>Supplier invoice records</span></div></article><article className="amber"><i><LuCalendarDays/></i><div><small>Pending Invoices</small><strong>{pendingCount}</strong><span>Awaiting review / processing</span></div></article><article className="green"><i><LuCheck/></i><div><small>Paid Invoices</small><strong>{paidCount}</strong><span>Successfully paid</span></div></article><article className="value"><i><LuCoins/></i><div><small>Total Invoice Value</small><strong>{money(invoiceTotal)}</strong><span>Across available records</span></div></article></section>
    <section className="supplier-invoice-table-card"><div className="supplier-invoice-filters"><label className="supplier-invoice-search"><LuSearch/><input aria-label="Search invoices" placeholder="Search by invoice no., PO no. or reference..." value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }}/></label><label><select aria-label="Filter by status" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>{statusOptions.map((item) => <option key={item}>{item}</option>)}</select><LuChevronDown/></label><label><LuCalendarDays/><select aria-label="Invoice date filter" value={period} onChange={(event) => setPeriod(event.target.value)}><option>Invoice Date</option><option>Last 30 days</option><option>This financial year</option></select><LuChevronDown/></label><label><LuCalendarDays/><select aria-label="Due date filter" value={dueFilter} onChange={(event) => setDueFilter(event.target.value)}><option>Due Date</option><option>Due this week</option><option>Overdue</option></select><LuChevronDown/></label><label><select aria-label="Filter by purchase order" value={poFilter} onChange={(event) => { setPoFilter(event.target.value); setPage(1); }}><option>Purchase Order</option>{[...new Set(invoices.map((invoice) => invoice.po))].map((po) => <option key={po}>{po}</option>)}</select><LuChevronDown/></label><button className="supplier-invoice-reset" type="button" onClick={reset}><LuRefreshCw/>Reset</button></div>
      <div className="supplier-invoice-scroll"><table className="supplier-invoice-table"><thead><tr><th><input type="checkbox" aria-label="Select all invoices"/></th>{['Invoice No.','Purchase Order (PO)','School / Campus','Amount (UGX)','Invoice Date','Due Date','Status','Actions'].map((heading) => <th key={heading}>{heading}</th>)}</tr></thead><tbody>{pageRows.map((invoice) => <tr key={invoice.id}><td><input type="checkbox" aria-label={`Select ${invoice.id}`}/></td><td className="supplier-invoice-id">{invoice.id}</td><td>{invoice.po}</td><td>{invoice.campus}</td><td className="supplier-invoice-amount">{invoice.amount.toLocaleString('en-US')}</td><td>{invoice.invoiceDate}</td><td>{invoiceDateLabel(invoice.dueDate)}</td><td><span className={`supplier-invoice-status ${invoice.status.toLowerCase().replaceAll(' ', '-')}`}>{invoice.status}</span></td><td className="supplier-invoice-actions"><button type="button" aria-label={`View ${invoice.id}`} onClick={() => { setActiveInvoice(invoice); setDialog('view'); }}><LuEye/></button><button type="button" aria-label={`More actions for ${invoice.id}`} aria-expanded={menuId === invoice.id} onClick={() => setMenuId(menuId === invoice.id ? null : invoice.id)}><LuEllipsis/></button>{menuId === invoice.id && <div className="supplier-invoice-row-menu"><button type="button" onClick={() => { setActiveInvoice(invoice); setDialog('view'); setMenuId(null); }}>View</button><button type="button" onClick={() => setNotice('Invoice update is unavailable because the backend has no supplier invoice endpoint.')}>Update</button></div>}</td></tr>)}</tbody></table>{pageRows.length === 0 && <p className="supplier-invoice-empty">{search || status !== 'All Statuses' ? 'No invoices match the selected filters.' : 'No supplier invoice records are available from the backend.'}</p>}</div>
      <footer className="supplier-invoice-pagination"><span>Showing {filtered.length ? (page - 1) * pageSize + 1 : 0}–{Math.min(page * pageSize, filtered.length)} of {filtered.length} invoices</span><div><label><select aria-label="Invoices per page" value={pageSize} onChange={(event) => { setPageSize(Number(event.target.value)); setPage(1); }}><option value={10}>10 per page</option><option value={25}>25 per page</option><option value={50}>50 per page</option></select><LuChevronDown/></label><button aria-label="Previous page" type="button" disabled={page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}>‹</button>{page > 1 && <button type="button" onClick={() => setPage(page - 1)}>{page - 1}</button>}<button className="active" type="button" aria-current="page">{page}</button>{page < pageCount && <button type="button" onClick={() => setPage(page + 1)}>{page + 1}</button>}<button aria-label="Next page" type="button" disabled={page >= pageCount} onClick={() => setPage((value) => Math.min(pageCount, value + 1))}>›</button></div></footer>
    </section>
    {dialog === 'create' && <InvoiceDialog className="supplier-create-invoice-dialog" title="Create invoice" subtitle={`Invoice creation is unavailable from the backend`} onClose={() => setDialog(null)}><form className="supplier-invoice-form supplier-create-invoice-form" onSubmit={createInvoice}>
      <label>Purchase order<select required value={selectedPurchaseOrder?.number ?? ''} onChange={(event) => setSelectedPurchaseOrder(eligiblePurchaseOrders.find((order) => order.number === event.target.value) ?? null)}><option value="">Select a purchase order</option>{eligiblePurchaseOrders.map((order) => <option key={order.number} value={order.number}>{order.number}</option>)}</select><small>Only purchase orders with an accepted goods received note can be invoiced.</small></label>
      <label>School / campus<input value={selectedPurchaseOrder?.campus ?? ''} readOnly placeholder="Filled in from the purchase order"/></label>
      <label>Invoice amount (UGX)<input name="amount" type="number" min="1" required value={createAmount} onChange={(event) => setCreateAmount(event.target.value)} placeholder="Enter amount"/><small>Choose a purchase order first.</small></label>
      <div className="supplier-invoice-date-attachment"><label>Due date<input name="dueDate" type="date" required value={createDueDate} onChange={(event) => setCreateDueDate(event.target.value)}/></label><label className="supplier-invoice-attach-button"><span>{createAttachment ? createAttachment.name : 'Attach invoice file'}</span><input type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg" onChange={(event) => setCreateAttachment(event.target.files?.[0] ?? null)}/></label></div>
      <section className="supplier-invoice-create-summary"><h3>Invoice summary</h3><small>Amount</small><strong className="supplier-invoice-summary-amount">{money(Number(createAmount) || 0)}</strong><dl><div><dt>Invoice no.</dt><dd>{nextInvoiceNumber}</dd></div><div><dt>Purchase order</dt><dd>{selectedPurchaseOrder?.number ?? '—'}</dd></div><div><dt>Goods received note</dt><dd>{selectedPurchaseOrder?.goodsReceivedNote ?? '—'}</dd></div><div><dt>Campus</dt><dd>{selectedPurchaseOrder?.campus ?? '—'}</dd></div><div><dt>Payment terms</dt><dd>{selectedPurchaseOrder?.paymentTerms ?? '—'}</dd></div><div><dt>Due date</dt><dd>{invoiceDateLabel(createDueDate)}</dd></div><div><dt>Attachment</dt><dd>{createAttachment?.name ?? 'None'}</dd></div></dl></section>
      <p className="supplier-invoice-demo-note">Invoice creation is unavailable because there is no supplier invoice endpoint. This form cannot submit or save an invoice.</p><footer><button type="button" onClick={() => setDialog(null)}>Cancel</button><button type="submit" name="action" value="draft">Save as draft</button><button className="primary" type="submit" name="action" value="submit">Submit invoice</button></footer>
    </form></InvoiceDialog>}
    {dialog === 'send' && <InvoiceDialog title="Send Invoice" onClose={() => setDialog(null)}><div className="supplier-invoice-form"><p>Invoice sending is unavailable because the backend has no supplier invoice endpoint.</p><footer><button type="button" onClick={() => setDialog(null)}>Close</button><button className="primary" type="button" disabled>Send unavailable</button></footer></div></InvoiceDialog>}
    {dialog === 'view' && activeInvoice && <InvoiceDialog title="Invoice details" subtitle={activeInvoice.id} onClose={() => setDialog(null)}><div className="supplier-invoice-detail"><p><span>Invoice no.</span><strong>{activeInvoice.id}</strong></p><p><span>Purchase order</span><strong>{activeInvoice.po}</strong></p><p><span>Goods received note</span><strong>{activeInvoice.goodsReceivedNote ?? '—'}</strong></p><p><span>School / Campus</span><strong>{activeInvoice.campus}</strong></p><p><span>Invoice amount</span><strong>{money(activeInvoice.amount)}</strong></p><p><span>Invoice date</span><strong>{activeInvoice.invoiceDate}</strong></p><p><span>Payment terms</span><strong>{activeInvoice.paymentTerms ?? '—'}</strong></p><p><span>Due date</span><strong>{invoiceDateLabel(activeInvoice.dueDate)}</strong></p><p><span>Attachment</span><strong>{activeInvoice.attachmentFile ? <button type="button" className="supplier-invoice-attachment-download" onClick={() => { const url = URL.createObjectURL(activeInvoice.attachmentFile!); const link = document.createElement('a'); link.href = url; link.download = activeInvoice.attachmentFile!.name; link.click(); URL.revokeObjectURL(url); }}>{activeInvoice.attachment}</button> : activeInvoice.attachment ?? 'None'}</strong></p><p><span>Status</span><strong>{activeInvoice.status}</strong></p><footer><button type="button" onClick={() => setDialog('update')}>Update</button><button className="primary" type="button" onClick={() => setDialog(null)}>Close</button></footer></div></InvoiceDialog>}
    {dialog === 'update' && activeInvoice && <InvoiceDialog title={`Update ${activeInvoice.id}`} onClose={() => setDialog(null)}><form className="supplier-invoice-form" onSubmit={updateInvoice}><label>Purchase Order<input name="po" defaultValue={activeInvoice.po} required/></label><label>School / Campus<input name="campus" defaultValue={activeInvoice.campus} required/></label><label>Invoice amount (UGX)<input name="amount" type="number" min="1" defaultValue={activeInvoice.amount} required/></label><label>Due date<input name="dueDate" defaultValue={activeInvoice.dueDate} required/></label><footer><button type="button" onClick={() => setDialog(null)}>Cancel</button><button className="primary" type="submit">Save Update</button></footer></form></InvoiceDialog>}
  </main>;
}
