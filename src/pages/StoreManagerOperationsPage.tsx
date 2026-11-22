import { StoreReceivingWorkspace } from '../components/stores/StoreReceivingWorkspace.tsx';
import { csvCell } from '../api/reports/spreadsheetCells.ts';
import { useState, type FormEvent, type ReactNode } from 'react';
import { LuDownload, LuFileText, LuSearch, LuX } from 'react-icons/lu';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import type { Navigate } from '../types';
import '../styles/storeManagerOperations.css';
import { SearchableSelect } from '../design-system/ui/index.ts';

type ReturnNote = { number: string; grn: string; po: string; supplier: string; item: string; quantity: number; reason: string; date: string; officer: string };
type TableRow = { id: string; cells: ReactNode[] };

const initialReturns: ReturnNote[] = [
  { number: 'GRN-RTN-2026-004', grn: 'GRN-2026-026', po: 'PO-2026-102', supplier: 'Eastline Traders', item: 'Lab Gloves', quantity: 4, reason: 'Damaged on arrival', date: '18 Nov 2026', officer: 'Sarah Chen' },
];
const reportTabs = ['Inventory Summary', 'Stock Movement', 'Goods Received', 'Goods Returned', 'Stock Issued', 'Stock Valuation', 'Stock Variance'] as const;

function sessionList<T>(key: string, fallback: T[]): T[] { try { return JSON.parse(window.sessionStorage.getItem(key) ?? 'null') ?? fallback; } catch { return fallback; } }
function saveSessionList<T>(key: string, value: T[]) { try { window.sessionStorage.setItem(key, JSON.stringify(value)); } catch { /* Demo still works in memory if storage is unavailable. */ } }

function WorkspaceFrame({ title, description, action, children }: { title: string; description: string; action?: ReactNode; children: ReactNode }) {
  return <DashboardPageLayout eyebrow="STORE MANAGEMENT" title={title} description={description} controls={action} className="store-operations-workspace">{children}</DashboardPageLayout>;
}
function LocalModal({ title, onClose, children, wide = false }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  return <div className="store-ops-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section className={`store-ops-modal ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}><header><h2>{title}</h2><button type="button" aria-label="Close" onClick={onClose}><LuX/></button></header>{children}</section></div>;
}
function LocalTable({ columns, rows }: { columns: string[]; rows: TableRow[] }) {
  return <div className="store-ops-table-scroll"><table className="store-ops-table"><thead><tr>{columns.map((column) => <th key={column}>{column}</th>)}</tr></thead><tbody>{rows.map((row) => <tr key={row.id}>{row.cells.map((cell, index) => <td key={`${row.id}-${index}`}>{cell}</td>)}</tr>)}</tbody></table>{rows.length === 0 && <p className="store-ops-empty">No records match the selected filters.</p>}</div>;
}
function DemoBanner() { return <div className="store-ops-demo-banner"><span>LOCAL DEMO WORKSPACE</span><small>Changes stay in this browser session. No backend or SAGE connection is active.</small></div>; }

function GoodsReturnNotes() {
  const [records, setRecords] = useState(() => sessionList('greenhill-store-demo-returns', initialReturns)); const [open, setOpen] = useState(false); const [notice, setNotice] = useState(''); const [selected, setSelected] = useState<ReturnNote | null>(null);
  function save(event: FormEvent<HTMLFormElement>) { event.preventDefault(); const form = new FormData(event.currentTarget); const record: ReturnNote = { number: `GRN-RTN-2026-${String(Date.now()).slice(-3)}`, grn: String(form.get('grn')), po: String(form.get('po')), supplier: String(form.get('supplier')), item: String(form.get('item')), quantity: Number(form.get('quantity')), reason: String(form.get('reason')), date: String(form.get('date')), officer: String(form.get('officer')) }; const next = [record,...records]; setRecords(next); saveSessionList('greenhill-store-demo-returns',next); setOpen(false); setNotice('Return note saved in this local demo. Rejected goods are not added to stock.'); }
  return <WorkspaceFrame title="Goods Return Notes" description="Record goods returned to suppliers, with original receipt references and inspection details."><DemoBanner/>{notice && <p className="store-ops-notice" role="status">{notice}<button onClick={() => setNotice('')}>×</button></p>}<section className="store-ops-card"><div className="store-ops-toolbar"><label><LuSearch/><input placeholder="Search return reference, GRN or supplier..."/></label><button className="primary" type="button" onClick={() => setOpen(true)}>Generate Return Note</button></div><LocalTable columns={['Return Reference','Original GRN','Purchase Order','Supplier','Returned Item','Qty.','Reason','Return Date','Actions']} rows={records.map((record) => ({ id: record.number, cells: [record.number,record.grn,record.po,record.supplier,record.item,record.quantity,record.reason,record.date,<button type="button" onClick={() => setSelected(record)}>View</button>] }))}/></section>{open && <LocalModal title="Generate Goods Return Note" onClose={() => setOpen(false)} wide><form className="store-ops-form store-ops-form-grid" onSubmit={save}><label>Original GRN<SearchableSelect name="grn"><option>GRN-2026-028</option><option>GRN-2026-027</option></SearchableSelect></label><label>Purchase Order<input name="po" defaultValue="PO-2026-109" required/></label><label>Supplier<input name="supplier" defaultValue="School Essentials Ltd" required/></label><label>Returned item<input name="item" defaultValue="Lab Gloves" required/></label><label>Quantity returned<input name="quantity" type="number" min="1" required/></label><label>Return date<input name="date" type="date" required/></label><label>Responsible officer<input name="officer" defaultValue="Sarah Chen" required/></label><label>Reason for return<SearchableSelect name="reason"><option>Damaged on arrival</option><option>Incorrect item</option><option>Quality issue</option><option>Excess quantity</option></SearchableSelect></label><label className="wide">Inspection remarks<textarea name="remarks" rows={3}/></label><p className="store-ops-muted wide">Returned or rejected items do not increase available inventory. This note is saved in this browser session only.</p><footer className="wide"><button type="button" onClick={() => setOpen(false)}>Cancel</button><button className="primary" type="submit">Save Return Note</button></footer></form></LocalModal>}{selected && <LocalModal title={`Return Note · ${selected.number}`} onClose={() => setSelected(null)}><dl className="store-ops-detail-list">{Object.entries(selected).map(([key,value]) => <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl></LocalModal>}</WorkspaceFrame>;
}

function ReportsAnalytics() {
  const [active, setActive] = useState<(typeof reportTabs)[number]>('Inventory Summary'); const [notice, setNotice] = useState('');
  const reportRows: Record<(typeof reportTabs)[number], string[][]> = { 'Inventory Summary': [['Stationery','2,140','1,860','87%'],['Teaching Aids','1,420','1,280','90%'],['Laboratory','740','612','83%']], 'Stock Movement': [['19 Nov 2026','GRN-2026-028','Exercise Books (A5)','Received','+120'],['19 Nov 2026','ISS-2026-116','A4 Paper (80gsm)','Issued','−25']], 'Goods Received': [['17 Nov 2026','GRN-2026-028','School Essentials Ltd','UGX 120,000','Pending Sync'],['14 Nov 2026','GRN-2026-027','Metro Office Supplies','UGX 458,000','Pending Sync']], 'Goods Returned': [['18 Nov 2026','GRN-RTN-2026-004','Lab Gloves','4','Damaged on arrival']], 'Stock Issued': [['19 Nov 2026','ISS-2026-116','A4 Paper (80gsm)','25','Administration'],['18 Nov 2026','ISS-2026-114','Marker Pens','12','Teaching']], 'Stock Valuation': [['Stationery','2,140','UGX 18,450,000'],['Teaching Aids','1,420','UGX 9,820,000'],['Laboratory','740','UGX 12,600,000']], 'Stock Variance': [['18 Nov 2026','Science Lab','Lab Gloves','Expected 64','Counted 60','−4'],['14 Nov 2026','Admin Block','Envelopes (A4)','Expected 485','Counted 485','0']] };
  const headers: Record<(typeof reportTabs)[number], string[]> = { 'Inventory Summary':['Category','Items','Available Quantity','Stock Health'], 'Stock Movement':['Date','Reference','Item','Movement Type','Quantity'], 'Goods Received':['Date','GRN','Supplier','Value','SAGE Status'], 'Goods Returned':['Date','Return Note','Item','Quantity','Reason'], 'Stock Issued':['Date','Issue Ref.','Item','Quantity','Department'], 'Stock Valuation':['Category','Quantity','Estimated Value'], 'Stock Variance':['Date','Location','Item','Expected','Counted','Variance'] };
  function exportCsv() { const csv = [headers[active].join(','), ...reportRows[active].map((row) => row.map(csvCell).join(','))].join('\n'); const url = URL.createObjectURL(new Blob([csv],{type:'text/csv'})); const a = document.createElement('a'); a.href=url; a.download=`${active.toLowerCase().replaceAll(' ','-')}-demo.csv`; a.click(); URL.revokeObjectURL(url); }
  return <WorkspaceFrame title="Reports & Analytics" description="Review store inventory, movements, receipts, returns and stock variance."><DemoBanner/>{notice && <p className="store-ops-notice" role="status">{notice}</p>}<section className="store-ops-card"><div className="store-report-filters"><label>From <input type="date"/></label><label>To <input type="date"/></label><label>Campus <SearchableSelect><option>All campuses</option><option>Main Store</option><option>East Campus</option><option>Science Lab</option></SearchableSelect></label><label>Category <SearchableSelect><option>All categories</option><option>Stationery</option><option>Teaching Aids</option><option>Laboratory</option></SearchableSelect></label><button type="button" onClick={() => { setNotice('Report filters reset.'); }}>Reset</button><button type="button" onClick={exportCsv}><LuDownload/>Export</button><button type="button" onClick={() => window.print()}><LuFileText/>Print</button></div><nav className="store-report-tabs">{reportTabs.map((tab) => <button type="button" key={tab} className={active === tab ? 'active' : ''} onClick={() => setActive(tab)}>{tab}</button>)}</nav><LocalTable columns={headers[active]} rows={reportRows[active].map((cells,index) => ({id:`${active}-${index}`,cells}))}/></section></WorkspaceFrame>;
}

export function StoreManagerOperationsPage({ page }: { page: string; navigate: Navigate }) {
  if (page === 'Goods Return Notes') return <GoodsReturnNotes/>;
  if (['Delivery Tracking', 'Receive Goods', 'Goods Received Notes', 'Purchase Orders'].includes(page)) {
    const receipts = page === 'Goods Received Notes';
    return <WorkspaceFrame title={page} description={receipts
      ? 'Review goods received notes and verify receipt drafts.'
      : 'Find orders waiting for goods and record what arrived.'}>
      <StoreReceivingWorkspace key={page} receipts={receipts} />
    </WorkspaceFrame>;
  }
  if (page === 'Reports & Analytics') return <ReportsAnalytics/>;
  return <WorkspaceFrame title={page} description="Store Manager workspace"><DemoBanner/></WorkspaceFrame>;
}
