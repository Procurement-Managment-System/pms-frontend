import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { LuCheck, LuChevronDown, LuChevronLeft, LuChevronRight, LuCircleCheck, LuFileText, LuLayers, LuRefreshCw, LuRotateCcw, LuSearch, LuShoppingCart, LuX } from 'react-icons/lu';
import { procurementRulesApi, type ProcurementRuleRecord } from '../api/configuration/procurementRules.ts';
import { requisitionsApi, type RequisitionRecord } from '../api/requisitions/requisitions.ts';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import { requestCode } from '../utils/recordCodes.ts';

type RequisitionTab = 'All Requisitions' | 'Approved' | 'Awaiting Method' | 'Under Procurement' | 'Returned';
const PAGE_SIZE = 5;
const currency = new Intl.NumberFormat('en-UG', { style: 'currency', currency: 'UGX', maximumFractionDigits: 0 });
const tabs: RequisitionTab[] = ['All Requisitions', 'Approved', 'Awaiting Method', 'Under Procurement', 'Returned'];

function amountFor(record: RequisitionRecord): number | null {
  if (record.estimated_total != null) {
    const value = Number(record.estimated_total);
    return Number.isFinite(value) ? value : null;
  }
  if (!record.items.length || record.items.some((item) => item.unit_price == null || item.unit_price === '')) return null;
  const totals = record.items.map((item) => Number(item.unit_price) * item.quantity);
  return totals.every(Number.isFinite) ? totals.reduce((sum, value) => sum + value, 0) : null;
}

function amountDate(value: string | null | undefined) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).format(date);
}

function rangeLabel(rule: ProcurementRuleRecord) {
  const min = Number(rule.min_amount);
  const max = rule.max_amount == null ? null : Number(rule.max_amount);
  const from = currency.format(Number.isFinite(min) ? min : 0);
  return max == null || !Number.isFinite(max) ? `From ${from}` : `${from} – ${currency.format(max)}`;
}

function matchesRule(value: number | null, rule: ProcurementRuleRecord) {
  if (value == null) return false;
  const min = Number(rule.min_amount);
  const max = rule.max_amount == null ? null : Number(rule.max_amount);
  return value >= min && (max == null || value <= max);
}

function statusLabel(status: string, sourcingStatus?: string) {
  if (status === 'SUBMITTED' && sourcingStatus === 'PENDING_APPROVAL') return 'Sourcing approval';
  const labels: Record<string, string> = {
    APPROVED: 'Approved', RECEIVED: 'Received', DELIVERED: 'Delivered', VERIFIED: 'Processed',
    RETURNED_FOR_REVISION: 'Returned', REJECTED: 'Rejected', DISPUTED: 'Delivery issue', SUBMITTED: 'In approval',
  };
  return labels[status] ?? status.replaceAll('_', ' ').toLocaleLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function ProcurementRequisitionsPage({ onViewRequest }: { onViewRequest: (id: number) => void }) {
  const [records, setRecords] = useState<RequisitionRecord[]>([]);
  const [rules, setRules] = useState<ProcurementRuleRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [rulesError, setRulesError] = useState('');
  const [revision, setRevision] = useState(0);
  const [activeTab, setActiveTab] = useState<RequisitionTab>('Approved');
  const [search, setSearch] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('all');
  const [valueFilter, setValueFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [methodRecord, setMethodRecord] = useState<RequisitionRecord | null>(null);
  const [selectedRule, setSelectedRule] = useState('');
  const [approvalDates, setApprovalDates] = useState<Record<number, string>>({});

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError(''); setRulesError('');
    void Promise.allSettled([
      requisitionsApi.listAll(controller.signal),
      procurementRulesApi.listActive(controller.signal),
    ]).then(([requisitionResult, rulesResult]) => {
      if (controller.signal.aborted) return;
      if (requisitionResult.status === 'fulfilled') setRecords(requisitionResult.value.filter((item) => item.status !== 'DRAFT'));
      else setError(requisitionResult.reason instanceof Error ? requisitionResult.reason.message : 'Procurement requisitions could not be loaded.');
      if (rulesResult.status === 'fulfilled') setRules(rulesResult.value.filter((rule) => rule.is_active).sort((a, b) => Number(a.min_amount) - Number(b.min_amount)));
      else setRulesError(rulesResult.reason instanceof Error ? rulesResult.reason.message : 'Procurement rules could not be loaded.');
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [revision]);

  const departments = [...new Map(records.filter((record) => record.department != null).map((record) => [String(record.department), record.department_name || `Department ${record.department}`]))];
  const tabRecords = useMemo(() => {
    switch (activeTab) {
      case 'Approved': return records.filter((record) => record.status === 'APPROVED');
      case 'Awaiting Method': return records.filter((record) => record.status === 'APPROVED' && !record.procurement_rule);
      case 'Under Procurement': return records.filter((record) => ['RECEIVED', 'DELIVERED'].includes(record.status));
      case 'Returned': return records.filter((record) => record.status === 'RETURNED_FOR_REVISION');
      default: return records;
    }
  }, [activeTab, records]);
  const filtered = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return tabRecords.filter((record) => {
      const amount = amountFor(record);
      const matchingRule = rules.find((rule) => matchesRule(amount, rule));
      const valueMatches = valueFilter === 'all' || String(matchingRule?.id ?? '') === valueFilter;
      const departmentMatches = departmentFilter === 'all' || String(record.department ?? '') === departmentFilter;
      const statusMatches = statusFilter === 'all' || record.status === statusFilter;
      const itemText = record.items.map((item) => item.item_name || item.catalogue_item_name || item.custom_name || '').join(' ');
      const requestId = requestCode(record.id);
      const searchMatches = !query || [requestId, String(record.id), record.title, record.department_name || '', itemText].join(' ').toLocaleLowerCase().includes(query);
      return valueMatches && departmentMatches && statusMatches && searchMatches;
    });
  }, [departmentFilter, rules, search, statusFilter, tabRecords, valueFilter]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const activePage = Math.min(page, pageCount);
  const visible = filtered.slice((activePage - 1) * PAGE_SIZE, activePage * PAGE_SIZE);
  const approvalDateRequestKey = visible.filter((record) => record.status === 'APPROVED').map((record) => record.id).join(',');
  const approved = records.filter((record) => record.status === 'APPROVED').length;
  const awaitingMethod = records.filter((record) => record.status === 'APPROVED' && !record.procurement_rule).length;
  const underProcurement = records.filter((record) => ['RECEIVED', 'DELIVERED'].includes(record.status)).length;
  const processed = records.filter((record) => record.status === 'VERIFIED').length;
  const counts: Record<RequisitionTab, number> = {
    'All Requisitions': records.length,
    Approved: approved,
    'Awaiting Method': awaitingMethod,
    'Under Procurement': underProcurement,
    Returned: records.filter((record) => record.status === 'RETURNED_FOR_REVISION').length,
  };

  useEffect(() => {
    const controller = new AbortController();
    const approvedOnPage = visible.filter((record) => record.status === 'APPROVED');
    if (!approvedOnPage.length) { setApprovalDates({}); return () => controller.abort(); }
    void Promise.all(approvedOnPage.map(async (record) => {
      const tracking = await requisitionsApi.tracking(record.id, controller.signal);
      const latest = tracking.reviews?.filter((review) => review.decision === 'approved').sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
      return latest ? [record.id, latest.created_at] as const : null;
    })).then((results) => {
      if (!controller.signal.aborted) setApprovalDates(Object.fromEntries(results.filter((entry): entry is NonNullable<typeof entry> => entry !== null)));
    }).catch(() => { if (!controller.signal.aborted) setApprovalDates({}); });
    return () => controller.abort();
  }, [approvalDateRequestKey, revision]);

  function resetFilters() {
    setSearch(''); setDepartmentFilter('all'); setValueFilter('all'); setStatusFilter('all'); setPage(1);
  }

  function openMethodDialog(record: RequisitionRecord) {
    setMethodRecord(record);
    const total = amountFor(record);
    const suggested = rules.find((rule) => matchesRule(total, rule));
    setSelectedRule(suggested ? String(suggested.id) : '');
  }

  return <DashboardPageLayout eyebrow="Procurement / Requisitions" title="Requisitions" description="Review approved requisitions and assign the procurement method defined by the configured value bands." className="procurement-requisitions" controls={<button type="button" className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-panel px-3 text-xs font-semibold text-content hover:bg-surface disabled:opacity-50" onClick={() => setRevision((value) => value + 1)} disabled={loading}><LuRefreshCw size={14} className={loading ? 'animate-spin' : ''}/>{loading ? 'Refreshing' : 'Refresh'}</button>}>
    {error && <div role="alert" className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-900 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200"><strong className="block">Requisitions could not be loaded</strong><span>{error}</span><button type="button" className="ml-3 underline" onClick={() => setRevision((value) => value + 1)}>Retry</button></div>}
    <section className="grid grid-cols-2 gap-3 xl:grid-cols-4" aria-label="Requisition status summary">
      <SummaryCard title="Approved Requisitions" value={loading ? '…' : approved} tone="violet" icon={<LuFileText size={20}/>}/>
      <SummaryCard title="Awaiting Method" value={loading ? '…' : awaitingMethod} tone="green" icon={<LuShoppingCart size={21}/>}/>
      <SummaryCard title="Under Procurement" value={loading ? '…' : underProcurement} tone="amber" icon={<LuLayers size={21}/>}/>
      <SummaryCard title="Processed" value={loading ? '…' : processed} tone="blue" icon={<LuCircleCheck size={21}/>}/>
    </section>

    <section className="overflow-hidden rounded-xl border border-line bg-panel shadow-sm">
      <div className="flex gap-1 overflow-x-auto border-b border-line px-3 pt-2" role="tablist" aria-label="Requisition status">
        {tabs.map((tab) => <button key={tab} type="button" role="tab" aria-selected={activeTab === tab} className={`shrink-0 border-b-2 px-3 py-3 text-xs font-semibold transition-colors ${activeTab === tab ? 'border-accent text-accent' : 'border-transparent text-muted hover:text-content'}`} onClick={() => {setActiveTab(tab);setPage(1);}}>{tab} <span className="ml-1 text-[10px]">({counts[tab]})</span></button>)}
      </div>
      <div className="grid gap-2 border-b border-line bg-surface/60 p-3 sm:grid-cols-2 xl:grid-cols-[minmax(190px,1.6fr)_repeat(3,minmax(135px,.8fr))_auto]">
        <label className="flex h-9 min-w-0 items-center gap-2 rounded-lg border border-line bg-panel px-2.5 text-muted"><LuSearch size={14}/><input className="min-w-0 flex-1 bg-transparent text-xs text-content outline-none placeholder:text-muted" value={search} onChange={(event) => {setSearch(event.target.value);setPage(1);}} placeholder="Search request ID, item, department…" aria-label="Search requisitions"/></label>
        <label className="grid gap-1 text-[9px] font-semibold text-muted"><span>Department</span><select className="h-9 rounded-lg border border-line bg-panel px-2 text-xs font-normal text-content" value={departmentFilter} onChange={(event) => {setDepartmentFilter(event.target.value);setPage(1);}}><option value="all">All Departments</option>{departments.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
        <label className="grid gap-1 text-[9px] font-semibold text-muted"><span>Value Range</span><select className="h-9 rounded-lg border border-line bg-panel px-2 text-xs font-normal text-content" value={valueFilter} onChange={(event) => {setValueFilter(event.target.value);setPage(1);}}><option value="all">All</option>{rules.map((rule) => <option key={rule.id} value={String(rule.id)}>{rule.name} · {rangeLabel(rule)}</option>)}</select></label>
        <label className="grid gap-1 text-[9px] font-semibold text-muted"><span>Status</span><select className="h-9 rounded-lg border border-line bg-panel px-2 text-xs font-normal text-content" value={statusFilter} onChange={(event) => {setStatusFilter(event.target.value);setPage(1);}}><option value="all">All statuses</option>{[...new Set(records.map((record) => record.status))].sort().map((status) => <option key={status} value={status}>{statusLabel(status)}</option>)}</select></label>
        <button type="button" className="inline-flex h-9 items-center justify-center gap-1.5 self-end rounded-lg border border-line bg-panel px-3 text-xs font-semibold text-muted hover:text-content" onClick={resetFilters}><LuRotateCcw size={13}/>Reset</button>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[850px] text-left text-xs">
          <thead className="bg-surface text-[9px] uppercase tracking-wide text-muted"><tr>{['Request ID','Description','Department','Value (UGX)','Approval Date','Procurement Method','Status','Actions'].map((heading) => <th key={heading} className="px-3 py-3 font-semibold">{heading}</th>)}</tr></thead>
          <tbody className="divide-y divide-line">
            {visible.map((record) => {
              const amount = amountFor(record);
              const rule = rules.find((candidate) => matchesRule(amount, candidate));
              const awaitingAssignment = record.status === 'APPROVED';
              return <tr key={record.id} className="transition-colors hover:bg-surface/60">
                <td className="whitespace-nowrap px-3 py-3"><button type="button" className="font-semibold text-accent underline-offset-2 hover:underline" onClick={() => onViewRequest(record.id)}>{requestCode(record.id)}</button></td>
                <td className="max-w-[220px] px-3 py-3"><span className="block truncate font-medium text-content" title={record.title}>{record.title || 'Purchase requisition'}</span><span className="mt-0.5 block text-[10px] text-muted">{record.items.length} item{record.items.length === 1 ? '' : 's'}</span></td>
                <td className="px-3 py-3 text-content">{record.department_name || '—'}</td>
                <td className="whitespace-nowrap px-3 py-3 font-medium text-content">{amount == null ? 'Not priced' : currency.format(amount)}</td>
                <td className="whitespace-nowrap px-3 py-3 text-muted">{amountDate(approvalDates[record.id])}</td>
                <td className="px-3 py-3 text-muted">{record.procurement_method_display || '—'}</td>
                <td className="px-3 py-3"><span className={`inline-flex whitespace-nowrap rounded-full px-2 py-1 text-[9px] font-semibold ${record.status === 'APPROVED' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200' : ['RETURNED_FOR_REVISION','REJECTED'].includes(record.status) ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-200' : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200'}`}>{statusLabel(record.status, record.sourcing_status)}</span></td>
                <td className="whitespace-nowrap px-3 py-3">{awaitingAssignment ? <button type="button" className="rounded-md border border-accent px-2.5 py-1.5 text-[10px] font-semibold text-accent hover:bg-accent/10" onClick={() => openMethodDialog(record)}>Assign Method</button> : <button type="button" className="rounded-md border border-line px-2.5 py-1.5 text-[10px] font-semibold text-content hover:bg-surface" onClick={() => onViewRequest(record.id)}>View</button>}{rule && <span className="sr-only">Suggested rule: {rule.name}</span>}</td>
              </tr>;
            })}
            {!loading && !error && !visible.length && <tr><td colSpan={8} className="px-4 py-12 text-center text-sm text-muted">No requisitions match this view.</td></tr>}
            {loading && <tr><td colSpan={8} className="px-4 py-12 text-center text-sm text-muted">Loading requisitions…</td></tr>}
          </tbody>
        </table>
      </div>
      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-surface/40 px-4 py-3 text-[10px] text-muted"><span>Showing {filtered.length ? (activePage - 1) * PAGE_SIZE + 1 : 0}–{Math.min(activePage * PAGE_SIZE, filtered.length)} of {filtered.length} requisitions</span><div className="flex items-center gap-1"><button type="button" aria-label="Previous page" disabled={activePage <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))} className="grid size-8 place-items-center rounded-lg border border-line bg-panel text-content disabled:opacity-40"><LuChevronLeft size={15}/></button>{Array.from({ length: Math.min(5, pageCount) }, (_, index) => {const number = Math.min(Math.max(1, activePage - 2) + index, pageCount);return <button key={number} type="button" aria-current={number === activePage ? 'page' : undefined} onClick={() => setPage(number)} className={`grid size-8 place-items-center rounded-lg border text-[10px] font-semibold ${number === activePage ? 'border-accent bg-accent text-white' : 'border-line bg-panel text-content hover:bg-surface'}`}>{number}</button>;})}<button type="button" aria-label="Next page" disabled={activePage >= pageCount} onClick={() => setPage((current) => Math.min(pageCount, current + 1))} className="grid size-8 place-items-center rounded-lg border border-line bg-panel text-content disabled:opacity-40"><LuChevronRight size={15}/></button></div></footer>
    </section>

    {rulesError && <p className="m-0 text-xs text-amber-700 dark:text-amber-300">Procurement rules could not be loaded: {rulesError}</p>}
    {!rulesError && !rules.length && <p className="m-0 text-xs text-muted">No active procurement rules were returned by the backend.</p>}

    {methodRecord && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-3 backdrop-blur-[2px]" role="presentation" onMouseDown={(event) => {if (event.target === event.currentTarget) setMethodRecord(null);}}><section role="dialog" aria-modal="true" aria-labelledby="assign-method-title" className="w-full max-w-lg rounded-2xl border border-line bg-panel p-5 text-content shadow-2xl sm:p-6"><div className="flex items-start justify-between gap-4"><div className="flex items-center gap-3"><span className="grid size-9 place-items-center rounded-lg bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300"><LuShoppingCart size={18}/></span><div><h2 id="assign-method-title" className="m-0 text-base font-bold">Assign Procurement Method</h2><p className="mb-0 mt-1 text-xs text-muted">{requestCode(methodRecord.id)}</p></div></div><button type="button" aria-label="Close dialog" className="rounded-md p-1 text-muted hover:bg-surface hover:text-content" onClick={() => setMethodRecord(null)}><LuX size={18}/></button></div>
      <dl className="mt-5 grid grid-cols-2 gap-x-5 gap-y-3 rounded-xl bg-surface/60 p-3 text-xs"><div><dt className="text-[10px] text-muted">Description</dt><dd className="mt-1 font-medium">{methodRecord.title}</dd></div><div><dt className="text-[10px] text-muted">Department</dt><dd className="mt-1 font-medium">{methodRecord.department_name || '—'}</dd></div><div><dt className="text-[10px] text-muted">Estimated value</dt><dd className="mt-1 font-medium">{amountFor(methodRecord) == null ? 'Pricing incomplete' : currency.format(amountFor(methodRecord)!)}</dd></div><div><dt className="text-[10px] text-muted">Configured value band</dt><dd className="mt-1 font-medium">{rules.find((rule) => String(rule.id) === selectedRule)?.name || 'Select a rule'}</dd></div></dl>
      <label className="mt-4 grid gap-1.5 text-xs font-semibold">Procurement method <span className="text-rose-600">*</span><span className="relative"><select className="h-10 w-full appearance-none rounded-lg border border-line bg-panel px-3 pr-9 text-xs font-normal text-content" value={selectedRule} onChange={(event) => setSelectedRule(event.target.value)}><option value="">Select procurement method</option>{rules.map((rule) => <option key={rule.id} value={String(rule.id)}>{rule.procurement_method_display} · {rangeLabel(rule)}</option>)}</select><LuChevronDown size={14} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted"/></span></label>
      {selectedRule && rules.find((rule) => String(rule.id) === selectedRule)?.description && <p className="mb-0 mt-2 text-[10px] text-muted">{rules.find((rule) => String(rule.id) === selectedRule)?.description}</p>}
      <div role="note" className="mt-4 rounded-lg border border-amber-300 bg-amber-50 p-3 text-[11px] leading-5 text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">The current Django requisition API has no procurement method field or assignment action. This selection cannot be saved yet.</div>
      <div className="mt-5 flex justify-end gap-2"><button type="button" className="rounded-lg border border-line bg-panel px-3 py-2 text-xs font-semibold text-content hover:bg-surface" onClick={() => setMethodRecord(null)}>Cancel</button><button type="button" className="inline-flex cursor-not-allowed items-center gap-1.5 rounded-lg bg-accent px-3 py-2 text-xs font-semibold text-white opacity-50" disabled title="Backend support for saving a procurement method is not available"><LuCheck size={14}/>Assign Method</button></div>
    </section></div>}
  </DashboardPageLayout>;
}

function SummaryCard({title,value,tone,icon}:{title:string;value:number|string;tone:'violet'|'green'|'amber'|'blue';icon:ReactNode}) {
  const tones = { violet: 'bg-violet-100 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300', green: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300', amber: 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300', blue: 'bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300' };
  return <article className="flex min-w-0 items-center gap-3 rounded-xl border border-line bg-panel p-3 shadow-sm sm:gap-4 sm:p-4"><span className={`grid size-10 shrink-0 place-items-center rounded-lg ${tones[tone]}`}>{icon}</span><div className="min-w-0"><h2 className="m-0 truncate text-[10px] font-semibold text-muted sm:text-xs">{title}</h2><strong className="mt-1 block text-xl font-bold leading-none text-content sm:text-2xl">{value}</strong></div></article>;
}
