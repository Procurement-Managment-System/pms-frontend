import { csvCell } from '../api/reports/spreadsheetCells.ts';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { LuActivity, LuCalendarDays, LuCheck, LuDownload, LuFileText, LuRefreshCw, LuTriangleAlert, LuX } from 'react-icons/lu';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import { financeAuditApi, type AuditActivityRecord, type FinanceAuditDetail, type FinanceAuditFilters } from '../api/activity.ts';
import { FinanceAlert } from '../components/finance/FinanceAlert.tsx';
import { FinanceStatusBadge } from '../components/finance/FinanceStatusBadge.tsx';
import '../styles/finance-audit-trail.css';
import { formatDateTime, kampalaDate, todayInKampala } from '../lib/format/index.ts';
import { DataTable } from '../components/data/index.ts';
import { Drawer, Input, SearchInput } from '../design-system/ui/index.ts';
import { DetailItem, DetailList, DetailSection } from '../components/detail/index.ts';

const PAGE_SIZE = 20;
const toneFor = (value: string) => {
  const status = value.toLowerCase();
  if (['success', 'successful', 'approved', 'completed', 'verified'].some((item) => status.includes(item))) return 'success';
  if (['flag', 'warning', 'exception', 'pending'].some((item) => status.includes(item))) return 'flagged';
  if (['reject', 'fail', 'error', 'denied'].some((item) => status.includes(item))) return 'rejected';
  return 'neutral';
};
const printValue = (value: unknown) => value == null || value === '' ? '—' : typeof value === 'object' ? JSON.stringify(value) : String(value);

export function FinanceAuditTrailPage({ audience = 'Finance' }: { audience?: string }) {
  const today = todayInKampala();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [activityType, setActivityType] = useState('');
  const [module, setModule] = useState('');
  const [user, setUser] = useState('');
  const [status, setStatus] = useState('');
  const [dateFrom, setDateFrom] = useState(() => kampalaDate(Date.now() - 30 * 86_400_000));
  const [dateTo, setDateTo] = useState(todayInKampala);
  const [selected, setSelected] = useState<FinanceAuditDetail | null>(null);
  const detailSequence = useRef(0);
  const [records, setRecords] = useState<AuditActivityRecord[]>([]);
  const [statusMatches, setStatusMatches] = useState<AuditActivityRecord[] | null>(null);
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);

  const filters = useMemo<FinanceAuditFilters>(() => ({
    module: module || undefined,
    action: activityType || undefined,
    actor: user.trim() || undefined,
    ...(/^REQ-\d+$/i.test(search.trim()) ? { requisition_reference: search.trim().toUpperCase() } : { search: search.trim() || undefined }),
    date_from: dateFrom || undefined,
    date_to: dateTo || undefined,
  }), [activityType, dateFrom, dateTo, module, search, user]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError(''); setStatusMatches(null);
    const load = status
      ? financeAuditApi.all(filters, controller.signal).then((all) => {
          const matches = all.filter((record) => record.status === status);
          if (!controller.signal.aborted) {
            setStatusMatches(matches);
            setCount(matches.length);
            setRecords(matches.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE));
          }
        })
      : financeAuditApi.list({ ...filters, page }, controller.signal).then((result) => {
          if (!controller.signal.aborted) { setRecords(result.results); setCount(result.count); }
        });
    void load.catch((reason: unknown) => {
      if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Audit activity could not be loaded.');
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [filters, page, refresh, status]);

  const successful = records.filter((record) => toneFor(record.status) === 'success').length;
  const flagged = records.filter((record) => toneFor(record.status) === 'flagged').length;
  const thisMonth = records.filter((record) => kampalaDate(record.created_at).slice(0, 7) === today.slice(0, 7)).length;
  const totalPages = Math.max(1, Math.ceil(count / PAGE_SIZE));
  const firstRow = count ? (page - 1) * PAGE_SIZE + 1 : 0;
  const lastRow = Math.min(page * PAGE_SIZE, count);

  function clearFilters() {
    setSearch(''); setActivityType(''); setModule(''); setUser(''); setStatus('');
    setDateFrom(''); setDateTo(''); setPage(1); setRefresh((value) => value + 1);
  }

  async function showRecord(id: number) {
    const sequence = ++detailSequence.current;
    setSelected(null);
    setError('');
    try {
      const record = await financeAuditApi.detail(id);
      if (sequence === detailSequence.current) setSelected(record);
    } catch (reason) {
      if (sequence === detailSequence.current) setError(reason instanceof Error ? reason.message : 'Could not load the audit record.');
    }
  }

  function closeDetails() {
    detailSequence.current += 1;
    setSelected(null);
  }

  async function exportCsv() {
    setError('');
    try {
      const all = await financeAuditApi.all(filters);
      const matching = status ? all.filter((record) => record.status === status) : all;
      const rows = [['Date & Time', 'User', 'Role', 'Activity', 'Module', 'Reference ID', 'Status', 'Details', 'Previous values', 'New values', 'IP address'], ...matching.map((record) => {
        const changes = Object.values(record.changes ?? {});
        const oldValues = changes.map((value) => value && typeof value === 'object' && 'from' in value ? (value as { from: unknown }).from : '').join('; ');
        const newValues = changes.map((value) => value && typeof value === 'object' && 'to' in value ? (value as { to: unknown }).to : '').join('; ');
        return [record.created_at, record.actor_name || 'System', record.actor_role || '', record.action, record.module, record.object_id || record.object_repr, record.status, record.details, oldValues, newValues, record.ip_address || ''];
      })];
      const csv = rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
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

    <DataTable
      label="Audit records"
      minWidthClass="min-w-240"
      loading={loading}
      toolbar={
        <div className="finance-audit-toolbar-card">
          <div className="finance-audit-toolbar-main">
            <SearchInput
              value={search}
              onValueChange={(value) => { setSearch(value); setPage(1); }}
              placeholder="Search by purchase request reference or details…"
              aria-label="Search audit records"
            />
            <label className="finance-audit-date-range">
              <LuCalendarDays size={15} aria-hidden="true" />
              <input
                aria-label="Date from"
                type="date"
                value={dateFrom}
                onChange={(event) => { setDateFrom(event.target.value); setPage(1); }}
              />
              <span aria-hidden="true">–</span>
              <input
                aria-label="Date to"
                type="date"
                value={dateTo}
                onChange={(event) => { setDateTo(event.target.value); setPage(1); }}
              />
            </label>
          </div>
          <div className="finance-audit-toolbar-filters">
            <TextFilter label="Activity Type" value={activityType} onChange={(value) => { setActivityType(value); setPage(1); }} />
            <TextFilter label="Module" value={module} onChange={(value) => { setModule(value); setPage(1); }} />
            <label className="finance-audit-filter-label">
              <span>User</span>
              <Input
                aria-label="User ID"
                inputMode="numeric"
                placeholder="Any user"
                value={user}
                onChange={(event) => { setUser(event.target.value.replace(/\D/g, '')); setPage(1); }}
              />
            </label>
            <TextFilter label="Status" value={status} onChange={(value) => { setStatus(value); setPage(1); }} />
            <button type="button" onClick={clearFilters} className="finance-audit-clear-filters">
              <LuX size={14} aria-hidden="true" /> Clear filters
            </button>
          </div>
          <div className="finance-audit-toolbar-footer">
            <span>{statusMatches ? 'Showing all matching records.' : 'Filters apply to all records.'}</span>
            <button
              type="button"
              onClick={() => void exportCsv()}
              disabled={loading || !count}
              className="finance-audit-download"
            >
              <LuDownload size={14} aria-hidden="true" /> Download CSV
            </button>
          </div>
        </div>
      }
      rows={records}
      rowKey={(record) => record.id}
      empty={{ title: 'No audit records match these filters.' }}
      summary={loading ? 'Loading audit records…' : `Showing ${firstRow}–${lastRow} of ${count.toLocaleString()} activities`}
      pagination={{ page, pageCount: totalPages, onPageChange: setPage }}
      columns={[
        { key: 'date', header: 'Date & Time', className: 'whitespace-nowrap text-muted', cell: (record) => formatDateTime(record.created_at) },
        { key: 'user', header: 'User', cell: (record) => record.actor_name || 'System' },
        { key: 'role', header: 'Role', cell: (record) => record.actor_role || 'Not available' },
        { key: 'activity', header: 'Activity', className: 'font-medium', cell: (record) => record.action || 'Activity' },
        { key: 'module', header: 'Module', cell: (record) => record.module || '—' },
        { key: 'reference', header: <span className="block text-center">Reference ID</span>, className: 'text-center text-muted', cell: (record) => record.object_id || record.object_repr || `AUD-${record.id}` },
        { key: 'status', header: 'Status', cell: (record) => <FinanceStatusBadge status={record.status || 'Recorded'} /> },
        { key: 'actions', header: 'Actions', cell: (record) => <button type="button" className="font-semibold text-accent hover:underline" onClick={() => void showRecord(record.id)}>View details</button> },
      ]}
    />

    {selected && (
<Drawer open onClose={closeDetails} title={selected.object_repr || selected.action} description="Audit Record Details" closeLabel="Close audit details">
<div className="mt-4 flex items-center gap-3 rounded-lg border border-line bg-surface p-3">
          <span className={`grid size-10 place-items-center rounded-lg ${toneFor(selected.status) === 'success' ? 'bg-emerald-500/15 text-emerald-600' : 'bg-accent/10 text-accent'}`}><LuFileText size={19}/></span>
          <div className="min-w-0 flex-1"><strong className="block truncate text-xs">{selected.action}</strong><small className="text-[9px] text-muted">Audit record AUD-{selected.id}</small></div>
          <span className={`finance-audit-status ${toneFor(selected.status)}`}>{selected.status || 'Recorded'}</span>
        </div>
        <DetailSection title="Activity Information">
          <DetailList>
          <DetailItem label="Audit record ID" value={`AUD-${selected.id}`}/><DetailItem label="Activity" value={selected.action}/><DetailItem label="Performed by" value={selected.actor_name || 'System'}/><DetailItem label="Role" value={selected.actor_role || 'Not available'}/><DetailItem label="Module" value={selected.module || '—'}/><DetailItem label="Reference ID" value={selected.object_id || selected.object_repr || '—'}/><DetailItem label="Date & Time" value={formatDateTime(selected.created_at)}/></DetailList>
        </DetailSection>
        {selected.requisition && <DetailSection title="Related purchase request">
          <DetailList columns={2}>
            <DetailItem label="Reference" value={selected.requisition.reference}/>
            <DetailItem label="Purchase request" value={selected.requisition.title}/>
            <DetailItem label="Department" value={selected.requisition.department || '—'}/>
            <DetailItem label="Status" value={selected.requisition.status}/>
          </DetailList>
        </DetailSection>}
        <DetailSection title="Change Details">
          <div className="rounded-lg border border-line bg-surface p-3"><span className="text-[9px] font-semibold uppercase text-muted">Reason or comments</span><p className="mb-0 mt-2 whitespace-pre-wrap text-[10px] leading-relaxed">{selected.details || 'No reason or comments recorded.'}</p></div>
          {Object.entries(selected.changes ?? {}).length ? <div className="mt-2 grid gap-2">{Object.entries(selected.changes ?? {}).map(([field, raw]) => {const change = raw && typeof raw === 'object' ? raw as Record<string, unknown> : {};return <div key={field} className="grid grid-cols-2 gap-2 rounded-lg bg-surface p-3"><div><span className="block text-[9px] text-muted">{field.replace(/_/g, ' ')} · previous</span><strong className="mt-1 block break-words text-[10px]">{printValue(change.from)}</strong></div><div><span className="block text-[9px] text-muted">{field.replace(/_/g, ' ')} · new</span><strong className="mt-1 block break-words text-[10px]">{printValue(change.to)}</strong></div></div>;})}</div> : <p className="mb-0 mt-2 text-[10px] text-muted">No changes are recorded for this activity.</p>}
        </DetailSection>
        <DetailSection title="System Information"><DetailItem label="Object type" value={selected.object_type || '—'}/></DetailSection>
        <button type="button" onClick={closeDetails} className="mt-4 w-full rounded-lg border border-line bg-panel px-3 py-2 text-xs font-semibold text-content hover:bg-surface">Close</button>
</Drawer>
)}
  </DashboardPageLayout>;
}

function SummaryCard({label,value,note,icon,tone}:{label:string;value:string;note:string;icon:ReactNode;tone:'accent'|'success'|'warning'}){
  return <article className="rounded-xl border border-line bg-panel p-3"><div className="flex items-center gap-3"><span className={`grid size-10 shrink-0 place-items-center rounded-lg ${tone==='success'?'bg-emerald-500/10 text-emerald-600 dark:text-emerald-300':tone==='warning'?'bg-amber-500/10 text-amber-700 dark:text-amber-300':'bg-accent/10 text-accent'}`}>{icon}</span><div className="min-w-0"><p className="m-0 text-[9px] font-semibold uppercase tracking-wide text-muted">{label}</p><strong className="mt-1 block text-xl font-bold text-content">{value}</strong><small className="mt-1 block text-[9px] text-muted">{note}</small></div></div></article>;
}
function TextFilter({label,value,onChange}:{label:string;value:string;onChange:(value:string)=>void}){
  return <label className="finance-audit-filter-label"><span>{label}</span><Input value={value} onChange={(event)=>onChange(event.target.value)} placeholder={`All ${label.toLocaleLowerCase()}s`} /> </label>;
}
