import { useMemo, useState, type ReactNode } from 'react';
import { LuActivity, LuCalendarDays, LuCheck, LuDownload, LuEye, LuFileText, LuRefreshCw, LuSearch, LuTriangleAlert, LuX } from 'react-icons/lu';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import '../styles/finance-audit-trail.css';

interface AuditActivityRecord { id: number; actor: number | null; actor_name: string | null; action: string; module: string; object_repr: string; details: string; status: string; created_at: string }
const sampleRecords: AuditActivityRecord[] = [
  { id: 1250, actor: 5, actor_name: 'Finance Officer', action: 'Invoice Verified', module: 'Invoices', object_repr: 'INV-0012', details: 'Invoice documents reviewed and verification completed.', status: 'Success', created_at: '2026-11-02T10:42:00Z' },
  { id: 1249, actor: 8, actor_name: 'Finance Manager', action: 'Payment Approved', module: 'Payments', object_repr: 'PAY-0041', details: 'Payment approved after checking supporting documents.', status: 'Success', created_at: '2026-11-02T10:15:00Z' },
  { id: 1248, actor: 5, actor_name: 'Finance Officer', action: 'Budget Updated', module: 'Budget', object_repr: 'BUD-0021', details: 'Budget allocation changed for the selected financial period.', status: 'Flagged', created_at: '2026-11-01T16:50:00Z' },
  { id: 1247, actor: 5, actor_name: 'Finance Officer', action: 'Invoice Rejected', module: 'Invoices', object_repr: 'INV-0010', details: 'Invoice was rejected because the supporting details did not match.', status: 'Rejected', created_at: '2026-11-01T14:22:00Z' },
  { id: 1246, actor: 8, actor_name: 'Finance Manager', action: 'Financial Coding Updated', module: 'Coding', object_repr: 'COD-0007', details: 'Financial code updated for the requisition.', status: 'Success', created_at: '2026-10-31T16:48:00Z' },
  { id: 1245, actor: 5, actor_name: 'Finance Officer', action: 'PO Payment Recorded', module: 'Purchase Orders', object_repr: 'PO-0099', details: 'Payment record linked to the purchase order.', status: 'Success', created_at: '2026-10-31T14:10:00Z' },
  { id: 1244, actor: 5, actor_name: 'Finance Officer', action: 'Budget Commitment', module: 'Budget', object_repr: 'COM-0038', details: 'Committed amount recorded against the department budget.', status: 'Success', created_at: '2026-10-31T12:05:00Z' },
  { id: 1243, actor: 8, actor_name: 'Finance Manager', action: 'Supplier Payment Update', module: 'Payments', object_repr: 'PAY-0039', details: 'Payment details updated; review the changed bank reference.', status: 'Flagged', created_at: '2026-10-30T15:42:00Z' },
  { id: 1242, actor: 5, actor_name: 'Finance Officer', action: 'Invoice Reversed', module: 'Invoices', object_repr: 'INV-0009', details: 'Invoice reversal recorded with a reviewer comment.', status: 'Rejected', created_at: '2026-10-30T11:03:00Z' },
  { id: 1241, actor: 8, actor_name: 'Finance Manager', action: 'Payment Processed', module: 'Payments', object_repr: 'PAY-0038', details: 'Payment processing completed successfully.', status: 'Success', created_at: '2026-10-29T09:18:00Z' },
  { id: 1240, actor: 5, actor_name: 'Finance Officer', action: 'Budget Period Updated', module: 'Budget', object_repr: 'BUD-0020', details: 'Financial period dates were updated.', status: 'Success', created_at: '2026-10-28T13:14:00Z' },
  { id: 1239, actor: 8, actor_name: 'Finance Manager', action: 'Cost Centre Changed', module: 'Coding', object_repr: 'CC-0042', details: 'Cost centre mapping changed and requires a second review.', status: 'Flagged', created_at: '2026-10-27T08:36:00Z' },
];
const dateValue = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const displayDate = (value: string) => {
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? '—' : new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Kampala' }).format(parsed);
};
const toneFor = (value: string) => {
  const status = value.toLowerCase();
  if (['success', 'successful', 'approved', 'completed', 'verified'].some((item) => status.includes(item))) return 'success';
  if (['flag', 'warning', 'exception', 'pending'].some((item) => status.includes(item))) return 'flagged';
  if (['reject', 'fail', 'error', 'denied'].some((item) => status.includes(item))) return 'rejected';
  return 'neutral';
};

export function FinanceAuditTrailPage() {
  const today = useMemo(() => new Date(), []);
  const monthAgo = useMemo(() => { const date = new Date(); date.setDate(date.getDate() - 30); return date; }, []);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState('');
  const [activityType, setActivityType] = useState('');
  const [module, setModule] = useState('');
  const [user, setUser] = useState('');
  const [status, setStatus] = useState('');
  const [dateFrom, setDateFrom] = useState(dateValue(monthAgo));
  const [dateTo, setDateTo] = useState(dateValue(today));
  const [selected, setSelected] = useState<AuditActivityRecord | null>(null);

  const modules = [...new Set(sampleRecords.map((record) => record.module).filter(Boolean))].sort();
  const users = [...new Set(sampleRecords.map((record) => record.actor_name || 'System'))].sort();
  const statuses = [...new Set(sampleRecords.map((record) => record.status).filter(Boolean))].sort();
  const activityTypes = [...new Set(sampleRecords.map((record) => record.action))].sort();
  const matchingRecords = useMemo(() => sampleRecords.filter((record) => {
    const haystack = [record.actor_name, record.action, record.module, record.object_repr, record.details, record.status].join(' ').toLocaleLowerCase();
    const date = record.created_at.slice(0, 10);
    return (!search.trim() || haystack.includes(search.trim().toLocaleLowerCase()))
      && (!activityType || record.action === activityType)
      && (!module || record.module === module)
      && (!user || (record.actor_name || 'System') === user)
      && (!status || record.status === status)
      && (!dateFrom || date >= dateFrom)
      && (!dateTo || date <= dateTo);
  }), [search, activityType, module, user, status, dateFrom, dateTo]);
  const count = matchingRecords.length;
  const records = matchingRecords.slice((page - 1) * pageSize, page * pageSize);
  const filteredRecords = records;
  const successful = matchingRecords.filter((record) => toneFor(record.status) === 'success').length;
  const flagged = matchingRecords.filter((record) => toneFor(record.status) === 'flagged').length;
  const thisMonth = matchingRecords.filter((record) => new Date(record.created_at).getMonth() === today.getMonth() && new Date(record.created_at).getFullYear() === today.getFullYear()).length;
  const totalPages = Math.max(1, Math.ceil(count / pageSize));
  const firstRow = count ? (page - 1) * pageSize + 1 : 0;
  const lastRow = Math.min(page * pageSize, count);

  function clearFilters() {
    setSearch(''); setActivityType(''); setModule(''); setUser(''); setStatus('');
    setDateFrom(''); setDateTo(''); setPage(1);
  }

  function exportCsv() {
    const rows = [['Date & Time', 'User', 'Activity', 'Reference', 'Module', 'Status', 'Details'], ...filteredRecords.map((record) => [record.created_at, record.actor_name || 'System', record.action, record.object_repr, record.module, record.status, record.details])];
    const csv = rows.map((row) => row.map((value) => `"${String(value ?? '').replaceAll('"', '""')}"`).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url; link.download = `finance-audit-trail-page-${page}.csv`; link.click();
    URL.revokeObjectURL(url);
  }

  return <DashboardPageLayout eyebrow="Finance / Audit Trail" title="Audit Trail" description="Track and review financial activities, approvals and changes across the procurement process." className="finance-audit-page" controls={<button type="button" onClick={() => {clearFilters();setSelected(null);}} className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-panel px-3 text-xs font-semibold text-content"><LuRefreshCw size={14}/>Reset filters</button>}>
    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Audit activity summary">
      <SummaryCard label="Total Activities" value={count.toLocaleString()} note="Matching audit records" icon={<LuActivity size={18}/>} tone="accent"/>
      <SummaryCard label="Successful Actions" value={successful.toLocaleString()} note="On this page" icon={<LuCheck size={18}/>} tone="success"/>
      <SummaryCard label="Flagged Activities" value={flagged.toLocaleString()} note="On this page" icon={<LuTriangleAlert size={18}/>} tone="warning"/>
      <SummaryCard label="Activities This Month" value={thisMonth.toLocaleString()} note="On this page" icon={<LuCalendarDays size={18}/>} tone="accent"/>
    </section>

    <section className="overflow-hidden rounded-xl border border-line bg-panel">
      <div className="grid gap-3 border-b border-line p-3 xl:grid-cols-[minmax(220px,1.5fr)_minmax(170px,.8fr)_repeat(4,minmax(120px,.7fr))]">
        <label className="flex min-h-9 items-center gap-2 rounded-lg border border-line bg-surface px-3 text-muted"><LuSearch size={14}/><input className="min-w-0 flex-1 bg-transparent text-xs text-content outline-none placeholder:text-muted" aria-label="Search audit records" placeholder="Search by reference, user or activity…" value={search} onChange={(event) => {setSearch(event.target.value);setPage(1);}}/></label>
        <label className="flex min-h-9 items-center gap-2 rounded-lg border border-line bg-surface px-2 text-muted"><LuCalendarDays size={13}/><input aria-label="Date from" className="w-full min-w-0 bg-transparent text-[10px] text-content" type="date" value={dateFrom} onChange={(event) => {setDateFrom(event.target.value);setPage(1);}}/><span className="text-muted">–</span><input aria-label="Date to" className="w-full min-w-0 bg-transparent text-[10px] text-content" type="date" value={dateTo} onChange={(event) => {setDateTo(event.target.value);setPage(1);}}/></label>
        <FilterSelect label="Activity Type" value={activityType} options={activityTypes} onChange={(value) => {setActivityType(value);setPage(1);}}/>
        <FilterSelect label="Module" value={module} options={modules} onChange={(value) => {setModule(value);setPage(1);}}/>
        <FilterSelect label="User" value={user} options={users} onChange={(value) => setUser(value)}/>
        <div className="flex gap-2"><div className="min-w-0 flex-1"><FilterSelect label="Status" value={status} options={statuses} onChange={setStatus}/></div><button type="button" onClick={clearFilters} className="inline-flex items-center gap-1 self-end whitespace-nowrap rounded-lg px-2 py-2 text-[10px] font-semibold text-accent hover:bg-surface"><LuX size={12}/>Clear</button></div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface/50 px-4 py-2 text-[10px] text-muted"><span>Showing {firstRow}–{lastRow} of {count.toLocaleString()} activities</span><button type="button" onClick={exportCsv} disabled={!filteredRecords.length} className="inline-flex items-center gap-1 rounded-md border border-line bg-panel px-2.5 py-1.5 font-semibold text-content disabled:opacity-50"><LuDownload size={12}/>Export CSV</button></div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[850px] text-left text-[10px]">
          <thead><tr className="border-b border-line text-[8px] uppercase tracking-wide text-muted">{['Date & Time','User','Activity','Reference','Module','Status','Actions'].map((heading)=><th key={heading} className="px-3 py-2.5">{heading}</th>)}</tr></thead>
          <tbody>{filteredRecords.map((record)=> <tr key={record.id} className="border-b border-line last:border-0 hover:bg-surface/60"><td className="whitespace-nowrap px-3 py-2.5 text-muted">{displayDate(record.created_at)}</td><td className="px-3 py-2.5"><span className="inline-flex items-center gap-1.5"><span className="grid size-5 place-items-center rounded-full bg-accent/10 text-[8px] font-bold text-accent">{(record.actor_name || 'S').slice(0,1).toUpperCase()}</span>{record.actor_name || 'System'}</span></td><td className="px-3 py-2.5 font-medium text-content">{record.action || 'Activity'}</td><td className="px-3 py-2.5 text-muted">{record.object_repr || `AUD-${record.id}`}</td><td className="px-3 py-2.5">{record.module || '—'}</td><td className="px-3 py-2.5"><span className={`finance-audit-status ${toneFor(record.status)}`}>{record.status || 'Recorded'}</span></td><td className="px-3 py-2.5"><button type="button" className="inline-flex items-center gap-1 font-semibold text-accent hover:underline" onClick={()=>setSelected(record)}><LuEye size={12}/>View</button></td></tr>)}</tbody>
        </table>
        {!filteredRecords.length && <p className="p-8 text-center text-xs text-muted">No audit records match these filters.</p>}
      </div>
      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-3 text-[10px] text-muted"><label className="flex items-center gap-2">Rows per page <select className="rounded-md border border-line bg-panel px-2 py-1 text-content" value={pageSize} onChange={(event)=>{setPageSize(Number(event.target.value));setPage(1);}}><option value={10}>10</option><option value={25}>25</option><option value={50}>50</option></select></label><div className="flex items-center gap-1"><button type="button" aria-label="Previous page" disabled={page<=1} onClick={()=>setPage((value)=>Math.max(1,value-1))} className="grid size-7 place-items-center rounded-md border border-line bg-panel disabled:opacity-40">‹</button>{Array.from({length:Math.min(3,totalPages)},(_,index)=>{const pageNumber=Math.min(Math.max(1,page-1)+index,totalPages);return <button key={pageNumber} type="button" aria-current={pageNumber===page?'page':undefined} onClick={()=>setPage(pageNumber)} className={`grid size-7 place-items-center rounded-md border text-[10px] ${pageNumber===page?'border-accent bg-accent text-white':'border-line bg-panel text-content'}`}>{pageNumber}</button>})}<button type="button" aria-label="Next page" disabled={page>=totalPages} onClick={()=>setPage((value)=>Math.min(totalPages,value+1))} className="grid size-7 place-items-center rounded-md border border-line bg-panel disabled:opacity-40">›</button><span className="ml-2">Page {page} of {totalPages}</span></div></footer>
    </section>

    {selected && <div className="fixed inset-0 z-50 flex justify-end bg-black/40" role="presentation" onMouseDown={(event)=>{if(event.target===event.currentTarget)setSelected(null);}}><aside role="dialog" aria-modal="true" aria-labelledby="audit-detail-title" className="finance-audit-detail h-full w-full max-w-md overflow-y-auto border-l border-line bg-panel p-4 text-content shadow-2xl"><div className="flex items-start justify-between gap-3"><div><p className="mb-1 text-[9px] font-semibold uppercase tracking-wide text-muted">Audit Record Details</p><h2 id="audit-detail-title" className="m-0 text-base font-bold">{selected.object_repr || selected.action}</h2></div><button type="button" aria-label="Close audit details" onClick={()=>setSelected(null)} className="rounded-md border border-line p-1.5 text-muted hover:bg-surface"><LuX size={15}/></button></div><div className="mt-4 flex items-center gap-3 rounded-lg border border-line bg-surface p-3"><span className={`grid size-10 place-items-center rounded-lg ${toneFor(selected.status)==='success'?'bg-emerald-500/15 text-emerald-600':'bg-accent/10 text-accent'}`}><LuFileText size={19}/></span><div className="min-w-0 flex-1"><strong className="block truncate text-xs">{selected.action}</strong><small className="text-[9px] text-muted">{selected.object_repr || `AUD-${selected.id}`}</small></div><span className={`finance-audit-status ${toneFor(selected.status)}`}>{selected.status || 'Recorded'}</span></div><DetailSection title="Activity Information"><Detail label="Reference ID" value={selected.object_repr || `AUD-${selected.id}`}/><Detail label="Activity" value={selected.action}/><Detail label="Performed by" value={selected.actor_name || 'System'}/><Detail label="Module" value={selected.module || '—'}/><Detail label="Date & Time" value={displayDate(selected.created_at)}/></DetailSection><DetailSection title="Change Details"><div className="rounded-lg border border-line bg-surface p-3"><span className="text-[9px] font-semibold uppercase text-muted">Recorded details</span><p className="mb-0 mt-2 whitespace-pre-wrap text-[10px] leading-relaxed">{selected.details || selected.object_repr || 'No additional change details were recorded.'}</p></div><div className="mt-2 grid grid-cols-2 gap-2"><div className="rounded-lg bg-surface p-3"><span className="block text-[9px] text-muted">Previous value</span><strong className="mt-1 block text-[10px]">Not recorded</strong></div><div className="rounded-lg bg-surface p-3"><span className="block text-[9px] text-muted">Current status</span><strong className="mt-1 block text-[10px]">{selected.status || 'Recorded'}</strong></div></div></DetailSection><DetailSection title="System Information"><Detail label="Module" value={selected.module || '—'}/><Detail label="Transaction ID" value={`AUD-${selected.id}`}/><Detail label="Actor ID" value={selected.actor == null ? 'System' : String(selected.actor)}/></DetailSection><button type="button" onClick={()=>setSelected(null)} className="mt-4 w-full rounded-lg border border-line bg-panel px-3 py-2 text-xs font-semibold text-content hover:bg-surface">Close</button></aside></div>}
  </DashboardPageLayout>;
}

function SummaryCard({label,value,note,icon,tone}:{label:string;value:string;note:string;icon:ReactNode;tone:'accent'|'success'|'warning'}){
  return <article className="rounded-xl border border-line bg-panel p-3"><div className="flex items-start justify-between gap-3"><div><p className="m-0 text-[9px] font-semibold uppercase tracking-wide text-muted">{label}</p><strong className="mt-2 block text-xl font-bold text-content">{value}</strong><small className="mt-1 block text-[9px] text-muted">{note}</small></div><span className={`rounded-lg p-2 ${tone==='success'?'bg-emerald-500/10 text-emerald-600 dark:text-emerald-300':tone==='warning'?'bg-amber-500/10 text-amber-700 dark:text-amber-300':'bg-accent/10 text-accent'}`}>{icon}</span></div></article>;
}

function FilterSelect({label,value,options,onChange}:{label:string;value:string;options:string[];onChange:(value:string)=>void}){
  const allLabel = label === 'Activity Type' ? 'All activities' : label === 'Status' ? 'All statuses' : `All ${label.toLocaleLowerCase()}s`;
  return <label className="grid min-w-0 gap-1 text-[8px] font-semibold text-muted"><span>{label}</span><select className="h-9 min-w-0 rounded-lg border border-line bg-surface px-2 text-[10px] font-normal text-content" value={value} onChange={(event)=>onChange(event.target.value)}><option value="">{allLabel}</option>{options.map((option)=><option key={option} value={option}>{option}</option>)}</select></label>;
}

function DetailSection({title,children}:{title:string;children:ReactNode}){
  return <section className="mt-4 border-t border-line pt-4"><h3 className="mb-3 mt-0 text-[10px] font-bold uppercase tracking-wide text-muted">{title}</h3><div className="grid gap-3">{children}</div></section>;
}

function Detail({label,value}:{label:string;value:string}){
  return <div><span className="block text-[9px] text-muted">{label}</span><strong className="mt-1 block break-words text-[10px] font-medium text-content">{value}</strong></div>;
}
