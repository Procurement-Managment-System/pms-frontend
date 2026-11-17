import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { LuActivity, LuCalendarDays, LuCheck, LuDownload, LuFileText, LuRefreshCw, LuSearch, LuTriangleAlert, LuX } from 'react-icons/lu';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import { activityApi, type AuditActivityRecord, type AuditLogFilters } from '../api/activity.ts';
import { FinanceAlert } from '../components/finance/FinanceAlert.tsx';
import { FinanceStatusBadge } from '../components/finance/FinanceStatusBadge.tsx';
import { requisitionsApi, type RequisitionRecord } from '../api/requisitions/requisitions.ts';
import '../styles/finance-audit-trail.css';

const PAGE_SIZE = 10;
const requestMoney = new Intl.NumberFormat('en-UG', { style: 'currency', currency: 'UGX', currencyDisplay: 'code', maximumFractionDigits: 0 });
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
const printValue = (value: unknown) => value == null || value === '' ? '—' : typeof value === 'object' ? JSON.stringify(value) : String(value);

export function FinanceAuditTrailPage({ audience = 'Finance' }: { audience?: string }) {
  const today = useMemo(() => new Date(), []);
  const monthAgo = useMemo(() => { const date = new Date(); date.setDate(date.getDate() - 30); return date; }, []);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [activityType, setActivityType] = useState('');
  const [module, setModule] = useState('');
  const [user, setUser] = useState('');
  const [status, setStatus] = useState('');
  const [dateFrom, setDateFrom] = useState(dateValue(monthAgo));
  const [dateTo, setDateTo] = useState(dateValue(today));
  const [selected, setSelected] = useState<AuditActivityRecord | null>(null);
  const [selectedRequest, setSelectedRequest] = useState<RequisitionRecord | null>(null);
  const [requestDetailLoading, setRequestDetailLoading] = useState(false);
  const [requestDetailError, setRequestDetailError] = useState('');
  const detailSequence = useRef(0);
  const [records, setRecords] = useState<AuditActivityRecord[]>([]);
  const [statusMatches, setStatusMatches] = useState<AuditActivityRecord[] | null>(null);
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);

  const filters = useMemo<AuditLogFilters>(() => ({
    module: module || undefined,
    action: activityType || undefined,
    actor: user.trim() || undefined,
    ...(search.trim() && /^\d+$/.test(search.trim()) ? { object_id: search.trim() } : { search: search.trim() || undefined }),
    date_from: dateFrom || undefined,
    date_to: dateTo || undefined,
  }), [activityType, dateFrom, dateTo, module, search, user]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError(''); setStatusMatches(null);
    const load = status
      ? activityApi.auditLogsAll(filters, controller.signal).then((all) => {
          const matches = all.filter((record) => record.status === status);
          if (!controller.signal.aborted) {
            setStatusMatches(matches);
            setCount(matches.length);
            setRecords(matches.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE));
          }
        })
      : activityApi.auditLogs({ ...filters, page, page_size: PAGE_SIZE }, controller.signal).then((result) => {
          if (!controller.signal.aborted) { setRecords(result.results); setCount(result.count); }
        });
    void load.catch((reason: unknown) => {
      if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Audit activity could not be loaded.');
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [filters, page, refresh, status]);

  const successful = records.filter((record) => toneFor(record.status) === 'success').length;
  const flagged = records.filter((record) => toneFor(record.status) === 'flagged').length;
  const thisMonth = records.filter((record) => new Date(record.created_at).getMonth() === today.getMonth() && new Date(record.created_at).getFullYear() === today.getFullYear()).length;
  const totalPages = Math.max(1, Math.ceil(count / PAGE_SIZE));
  const firstRow = count ? (page - 1) * PAGE_SIZE + 1 : 0;
  const lastRow = Math.min(page * PAGE_SIZE, count);

  function clearFilters() {
    setSearch(''); setActivityType(''); setModule(''); setUser(''); setStatus('');
    setDateFrom(''); setDateTo(''); setPage(1); setRefresh((value) => value + 1);
  }

  async function showRecord(id: number) {
    const sequence = ++detailSequence.current;
    setSelected(null); setSelectedRequest(null); setRequestDetailLoading(false); setRequestDetailError('');
    try {
      const record = await activityApi.auditLog(id);
      if (sequence !== detailSequence.current) return;
      setSelected(record);
      const requestId = (record.object_type?.toLowerCase().includes('requisition') || /\brequest\b/i.test(record.object_type || '')) && /^\d+$/.test(record.object_id || '')
        ? Number(record.object_id)
        : null;
      if (requestId !== null) {
        setRequestDetailLoading(true);
        try {
          const request = await requisitionsApi.getVisible(requestId);
          if (sequence === detailSequence.current) setSelectedRequest(request);
        } catch (reason) {
          if (sequence === detailSequence.current) setRequestDetailError(reason instanceof Error ? reason.message : 'The linked requisition could not be loaded.');
        } finally {
          if (sequence === detailSequence.current) setRequestDetailLoading(false);
        }
      }
    } catch (reason) {
      if (sequence === detailSequence.current) setError(reason instanceof Error ? reason.message : 'Audit record details could not be loaded.');
    } finally {
    }
  }

  function closeDetails() {
    detailSequence.current += 1;
    setSelected(null); setSelectedRequest(null); setRequestDetailLoading(false); setRequestDetailError('');
  }

  async function exportCsv() {
    setError('');
    try {
      const all = await activityApi.auditLogsAll(filters);
      const matching = status ? all.filter((record) => record.status === status) : all;
      const rows = [['Date & Time', 'User', 'Role', 'Activity', 'Module', 'Reference ID', 'Status', 'Details', 'Previous values', 'New values', 'IP address'], ...matching.map((record) => {
        const changes = Object.values(record.changes ?? {});
        const oldValues = changes.map((value) => value && typeof value === 'object' && 'from' in value ? (value as { from: unknown }).from : '').join('; ');
        const newValues = changes.map((value) => value && typeof value === 'object' && 'to' in value ? (value as { to: unknown }).to : '').join('; ');
        return [record.created_at, record.actor_name || 'System', record.actor_role || '', record.action, record.module, record.object_id || record.object_repr, record.status, record.details, oldValues, newValues, record.ip_address || ''];
      })];
      const csv = rows.map((row) => row.map((value) => `"${String(value ?? '').replaceAll('"', '""')}"`).join(',')).join('\r\n');
      const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
      const link = document.createElement('a'); link.href = url; link.download = 'audit-trail.csv'; link.click(); URL.revokeObjectURL(url);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Audit export could not be loaded.'); }
  }

  return <DashboardPageLayout eyebrow={`${audience} / Audit Trail`} title="Audit Trail" description="Track and review activities, approvals and changes across the procurement process." className={`finance-audit-page ${audience === 'Budget Holder' ? 'budget-holder-audit' : ''}`} controls={<button type="button" onClick={() => { clearFilters(); closeDetails(); }} className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-panel px-3 text-xs font-semibold text-content"><LuRefreshCw size={14}/>Reset filters</button>}>
    {error && <FinanceAlert tone="error">{error}</FinanceAlert>}
    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Audit activity summary">
      <SummaryCard label="Total Activities" value={count.toLocaleString()} note="Matching audit records" icon={<LuActivity size={18}/>} tone="accent"/>
      <SummaryCard label="Successful Actions" value={successful.toLocaleString()} note="On this page" icon={<LuCheck size={18}/>} tone="success"/>
      <SummaryCard label="Flagged Activities" value={flagged.toLocaleString()} note="On this page" icon={<LuTriangleAlert size={18}/>} tone="warning"/>
      <SummaryCard label="Activities This Month" value={thisMonth.toLocaleString()} note="On this page" icon={<LuCalendarDays size={18}/>} tone="accent"/>
    </section>

    <section className="overflow-hidden rounded-xl border border-line bg-panel">
      <div className="grid gap-3 border-b border-line p-3 xl:grid-cols-[minmax(220px,1.5fr)_minmax(170px,.8fr)_repeat(4,minmax(120px,.7fr))]">
        <label className="flex min-h-9 items-center gap-2 rounded-lg border border-line bg-surface px-3 text-muted"><LuSearch size={14}/><input className="min-w-0 flex-1 bg-transparent text-xs text-content outline-none placeholder:text-muted" aria-label="Search audit records" placeholder="Search by reference or transaction ID…" value={search} onChange={(event) => {setSearch(event.target.value);setPage(1);}}/></label>
        <label className="flex min-h-9 items-center gap-2 rounded-lg border border-line bg-surface px-2 text-muted"><LuCalendarDays size={13}/><input aria-label="Date from" className="w-full min-w-0 bg-transparent text-[10px] text-content" type="date" value={dateFrom} onChange={(event) => {setDateFrom(event.target.value);setPage(1);}}/><span className="text-muted">–</span><input aria-label="Date to" className="w-full min-w-0 bg-transparent text-[10px] text-content" type="date" value={dateTo} onChange={(event) => {setDateTo(event.target.value);setPage(1);}}/></label>
        <TextFilter label="Activity Type" value={activityType} onChange={(value) => {setActivityType(value);setPage(1);}}/>
        <TextFilter label="Module" value={module} onChange={(value) => {setModule(value);setPage(1);}}/>
        <label className="grid min-w-0 gap-1 text-[8px] font-semibold text-muted"><span>User</span><input aria-label="User ID" className="h-9 min-w-0 rounded-lg border border-line bg-surface px-2 text-[10px] font-normal text-content" inputMode="numeric" placeholder="Any user" value={user} onChange={(event) => {setUser(event.target.value.replace(/\D/g, ''));setPage(1);}}/></label>
        <div className="flex gap-2"><div className="min-w-0 flex-1"><TextFilter label="Status" value={status} onChange={(value) => {setStatus(value);setPage(1);}}/></div><button type="button" onClick={clearFilters} className="inline-flex items-center gap-1 self-end whitespace-nowrap rounded-lg px-2 py-2 text-[10px] font-semibold text-accent hover:bg-surface"><LuX size={12}/>Clear</button></div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface/50 px-4 py-2 text-[10px] text-muted"><span>{loading ? 'Loading audit records…' : `Showing ${firstRow}–${lastRow} of ${count.toLocaleString()} activities`}</span><button type="button" onClick={() => void exportCsv()} disabled={loading || !count} className="inline-flex items-center gap-1 rounded-md border border-line bg-panel px-2.5 py-1.5 font-semibold text-content disabled:opacity-50"><LuDownload size={12}/>Export all filtered CSV</button></div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[960px] text-left text-[10px]">
          <thead><tr className="border-b border-line text-[8px] uppercase tracking-wide text-muted">{['Date & Time','User','Role','Activity','Module','Reference ID','Status','Actions'].map((heading)=><th key={heading} className="px-3 py-2.5">{heading}</th>)}</tr></thead>
          <tbody>{records.map((record)=> <tr key={record.id} className="border-b border-line last:border-0 hover:bg-surface/60"><td className="whitespace-nowrap px-3 py-2.5 text-muted">{displayDate(record.created_at)}</td><td className="px-3 py-2.5">{record.actor_name || 'System'}</td><td className="px-3 py-2.5">{record.actor_role || 'Not provided by API'}</td><td className="px-3 py-2.5 font-medium text-content">{record.action || 'Activity'}</td><td className="px-3 py-2.5">{record.module || '—'}</td><td className="px-3 py-2.5 text-muted">{record.object_id || record.object_repr || `AUD-${record.id}`}</td><td className="px-3 py-2.5"><FinanceStatusBadge status={record.status || 'Recorded'} /></td><td className="px-3 py-2.5"><button type="button" className="font-semibold text-accent hover:underline" onClick={()=>void showRecord(record.id)}>View details</button></td></tr>)}</tbody>
        </table>
        {!loading && !records.length && <p className="p-8 text-center text-xs text-muted">No audit records match these filters.</p>}
      </div>
      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-3 text-[10px] text-muted"><span>{statusMatches ? 'Status was filtered across all matching backend pages.' : 'Filters use the audit API’s server-side query parameters.'}</span><div className="flex items-center gap-1"><button type="button" aria-label="Previous page" disabled={page<=1} onClick={()=>setPage((value)=>Math.max(1,value-1))} className="grid size-7 place-items-center rounded-md border border-line bg-panel disabled:opacity-40">‹</button><span className="mx-2">Page {page} of {totalPages}</span><button type="button" aria-label="Next page" disabled={page>=totalPages} onClick={()=>setPage((value)=>Math.min(totalPages,value+1))} className="grid size-7 place-items-center rounded-md border border-line bg-panel disabled:opacity-40">›</button></div></footer>
    </section>

    {selected && <div className="fixed inset-0 z-50 flex justify-end bg-black/40" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) closeDetails(); }}>
      <aside role="dialog" aria-modal="true" aria-labelledby="audit-detail-title" className="finance-audit-detail h-full w-full max-w-md overflow-y-auto border-l border-line bg-panel p-4 text-content shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div><p className="mb-1 text-[9px] font-semibold uppercase tracking-wide text-muted">Audit Record Details</p><h2 id="audit-detail-title" className="m-0 text-base font-bold">{selected.object_repr || selected.action}</h2></div>
          <button type="button" aria-label="Close audit details" onClick={closeDetails} className="rounded-md border border-line p-1.5 text-muted hover:bg-surface"><LuX size={15}/></button>
        </div>
        <div className="mt-4 flex items-center gap-3 rounded-lg border border-line bg-surface p-3">
          <span className={`grid size-10 place-items-center rounded-lg ${toneFor(selected.status) === 'success' ? 'bg-emerald-500/15 text-emerald-600' : 'bg-accent/10 text-accent'}`}><LuFileText size={19}/></span>
          <div className="min-w-0 flex-1"><strong className="block truncate text-xs">{selected.action}</strong><small className="text-[9px] text-muted">Audit record AUD-{selected.id}</small></div>
          <span className={`finance-audit-status ${toneFor(selected.status)}`}>{selected.status || 'Recorded'}</span>
        </div>
        <DetailSection title="Activity Information">
          <Detail label="Audit record ID" value={`AUD-${selected.id}`}/><Detail label="Activity" value={selected.action}/><Detail label="Performed by" value={selected.actor_name || 'System'}/><Detail label="Role" value={selected.actor_role || 'Not provided by API'}/><Detail label="Module" value={selected.module || '—'}/><Detail label="Reference ID" value={selected.object_id || selected.object_repr || '—'}/><Detail label="Date & Time" value={displayDate(selected.created_at)}/><Detail label="IP address" value={selected.ip_address || 'Not provided'}/>
        </DetailSection>
        {(requestDetailLoading || requestDetailError || selectedRequest) && <DetailSection title="Related Requisition">
          {requestDetailLoading && <p role="status" className="mb-0 text-[10px] text-muted">Loading linked requisition details…</p>}
          {requestDetailError && <p role="alert" className="mb-0 text-[10px] text-rose-700">{requestDetailError}</p>}
          {selectedRequest && <>
            <div className="grid grid-cols-2 gap-3 rounded-lg border border-line bg-surface p-3">
              <Detail label="Request" value={selectedRequest.title || `REQ-${selectedRequest.id}`}/>
              <Detail label="Status" value={selectedRequest.status_display || selectedRequest.status}/>
              <Detail label="Requested by" value={selectedRequest.requester_name || '—'}/>
              <Detail label="Department" value={selectedRequest.department_name || '—'}/>
              <Detail label="Submitted" value={selectedRequest.submitted_at ? displayDate(selectedRequest.submitted_at) : displayDate(selectedRequest.created_at)}/>
              <Detail label="Required date" value={selectedRequest.required_date || '—'}/>
            </div>
            <div className="grid gap-2">
              {selectedRequest.items.map((item) => <div key={item.id} className="flex items-start justify-between gap-3 rounded-lg border border-line bg-surface p-3 text-[10px]">
                <span className="min-w-0"><strong className="block break-words">{item.custom_name || item.catalogue_item_name || item.item_name || 'Request item'}</strong><small className="text-muted">Quantity: {item.quantity}{item.unit ? ` ${item.unit}` : ''}</small></span>
                <span className="shrink-0 font-semibold">{item.line_total != null ? requestMoney.format(Number(item.line_total)) : item.unit_price != null ? requestMoney.format(Number(item.unit_price) * Number(item.quantity)) : 'Price pending'}</span>
              </div>)}
            </div>
            <div className="rounded-lg border border-line bg-surface p-3"><span className="text-[9px] font-semibold uppercase text-muted">Justification</span><p className="mb-0 mt-2 whitespace-pre-wrap text-[10px] leading-relaxed">{selectedRequest.justification || 'No justification recorded.'}</p></div>
          </>}
        </DetailSection>}
        <DetailSection title="Change Details">
          <div className="rounded-lg border border-line bg-surface p-3"><span className="text-[9px] font-semibold uppercase text-muted">Reason or comments</span><p className="mb-0 mt-2 whitespace-pre-wrap text-[10px] leading-relaxed">{selected.details || 'No reason or comments recorded.'}</p></div>
          {Object.entries(selected.changes ?? {}).length ? <div className="mt-2 grid gap-2">{Object.entries(selected.changes ?? {}).map(([field, raw]) => {const change = raw && typeof raw === 'object' ? raw as Record<string, unknown> : {};return <div key={field} className="grid grid-cols-2 gap-2 rounded-lg bg-surface p-3"><div><span className="block text-[9px] text-muted">{field.replace(/_/g, ' ')} · previous</span><strong className="mt-1 block break-words text-[10px]">{printValue(change.from)}</strong></div><div><span className="block text-[9px] text-muted">{field.replace(/_/g, ' ')} · new</span><strong className="mt-1 block break-words text-[10px]">{printValue(change.to)}</strong></div></div>;})}</div> : <p className="mb-0 mt-2 text-[10px] text-muted">The API returned no field changes for this audit record.</p>}
        </DetailSection>
        <DetailSection title="System Information"><Detail label="Object type" value={selected.object_type || '—'}/><Detail label="User agent" value={selected.user_agent || 'Not provided'}/></DetailSection>
        <button type="button" onClick={closeDetails} className="mt-4 w-full rounded-lg border border-line bg-panel px-3 py-2 text-xs font-semibold text-content hover:bg-surface">Close</button>
      </aside>
    </div>}
  </DashboardPageLayout>;
}

function SummaryCard({label,value,note,icon,tone}:{label:string;value:string;note:string;icon:ReactNode;tone:'accent'|'success'|'warning'}){
  return <article className="rounded-xl border border-line bg-panel p-3"><div className="flex items-center gap-3"><span className={`grid size-10 shrink-0 place-items-center rounded-lg ${tone==='success'?'bg-emerald-500/10 text-emerald-600 dark:text-emerald-300':tone==='warning'?'bg-amber-500/10 text-amber-700 dark:text-amber-300':'bg-accent/10 text-accent'}`}>{icon}</span><div className="min-w-0"><p className="m-0 text-[9px] font-semibold uppercase tracking-wide text-muted">{label}</p><strong className="mt-1 block text-xl font-bold text-content">{value}</strong><small className="mt-1 block text-[9px] text-muted">{note}</small></div></div></article>;
}
function TextFilter({label,value,onChange}:{label:string;value:string;onChange:(value:string)=>void}){
  return <label className="grid min-w-0 gap-1 text-[8px] font-semibold text-muted"><span>{label}</span><input className="h-9 min-w-0 rounded-lg border border-line bg-surface px-2 text-[10px] font-normal text-content" value={value} onChange={(event)=>onChange(event.target.value)} placeholder={`All ${label.toLocaleLowerCase()}s`}/></label>;
}

function DetailSection({title,children}:{title:string;children:ReactNode}){
  return <section className="mt-4 border-t border-line pt-4"><h3 className="mb-3 mt-0 text-[10px] font-bold uppercase tracking-wide text-muted">{title}</h3><div className="grid gap-3">{children}</div></section>;
}

function Detail({label,value}:{label:string;value:string}){
  return <div><span className="block text-[9px] text-muted">{label}</span><strong className="mt-1 block break-words text-[10px] font-medium text-content">{value}</strong></div>;
}
