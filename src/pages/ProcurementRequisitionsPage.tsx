import { useMemo, useState, type ReactNode } from 'react';
import { LuChevronLeft, LuChevronRight, LuCircleCheck, LuDownload, LuFileText, LuFilter, LuLayers, LuRotateCcw, LuSearch, LuShoppingCart } from 'react-icons/lu';
import type { ProcurementRuleRecord } from '../api/configuration/procurementRules.ts';
import type { RequisitionRecord } from '../api/requisitions/requisitions.ts';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import { requestCode } from '../utils/recordCodes.ts';
import { ProcurementRequisitionDetail } from './procurement/ProcurementRequisitionDetail.tsx';
import { ProcurementMethodAssignment } from './procurement/ProcurementMethodAssignment.tsx';
import { SupplierQuotationsPage } from './procurement/SupplierQuotationsPage.tsx';
import { SupplierEvaluationPage } from './procurement/SupplierEvaluationPage.tsx';
import { procurementDemoRequisitions, procurementDemoRules } from '../data/procurementDemo.ts';

type RequisitionTab = 'All' | 'Needs Method' | 'Method Assigned' | 'In Sourcing' | 'Completed';
const PAGE_SIZE = 5;
const currency = new Intl.NumberFormat('en-UG', { style: 'currency', currency: 'UGX', maximumFractionDigits: 0 });
const tabs: RequisitionTab[] = ['All', 'Needs Method', 'Method Assigned', 'In Sourcing', 'Completed'];
const workflowStages = ['Requisition', 'Method', 'Sourcing', 'Quotations', 'Evaluation', 'Committee', 'Award', 'PO', 'Delivery', 'GRN'];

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

export function ProcurementRequisitionsPage() {
  const records = procurementDemoRequisitions;
  const rules: ProcurementRuleRecord[] = procurementDemoRules;
  const [activeTab, setActiveTab] = useState<RequisitionTab>('Needs Method');
  const [search, setSearch] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [departmentFilter, setDepartmentFilter] = useState('all');
  const [valueFilter, setValueFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [methodRecord, setMethodRecord] = useState<RequisitionRecord | null>(null);
  const [detailRecordId, setDetailRecordId] = useState<number | null>(null);
  const [showQuotations, setShowQuotations] = useState(false);
  const [showEvaluation, setShowEvaluation] = useState(false);
  const approvalDates = Object.fromEntries(records.filter((record) => record.status === 'APPROVED' && record.submitted_at).map((record) => [record.id, record.submitted_at as string]));

  const departments = [...new Map(records.filter((record) => record.department != null).map((record) => [String(record.department), record.department_name || `Department ${record.department}`]))];
  const tabRecords = useMemo(() => {
    switch (activeTab) {
      case 'Needs Method': return records.filter((record) => record.status === 'APPROVED' && !record.procurement_rule && !record.procurement_method_display);
      case 'Method Assigned': return records.filter((record) => record.status === 'APPROVED' && Boolean(record.procurement_rule || record.procurement_method_display));
      case 'In Sourcing': return records.filter((record) => Boolean(record.sourcing_status) || record.status === 'SUBMITTED' && Boolean(record.procurement_rule || record.procurement_method_display));
      case 'Completed': return records.filter((record) => ['DELIVERED', 'VERIFIED'].includes(record.status));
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
  const approved = records.filter((record) => record.status === 'APPROVED').length;
  const awaitingMethod = records.filter((record) => record.status === 'APPROVED' && !record.procurement_rule && !record.procurement_method_display).length;
  const underProcurement = records.filter((record) => ['RECEIVED', 'DELIVERED'].includes(record.status)).length;
  const processed = records.filter((record) => record.status === 'VERIFIED').length;
  const counts: Record<RequisitionTab, number> = {
    All: records.length,
    'Needs Method': awaitingMethod,
    'Method Assigned': records.filter((record) => record.status === 'APPROVED' && Boolean(record.procurement_rule || record.procurement_method_display)).length,
    'In Sourcing': records.filter((record) => Boolean(record.sourcing_status) || record.status === 'SUBMITTED' && Boolean(record.procurement_rule || record.procurement_method_display)).length,
    Completed: records.filter((record) => ['DELIVERED', 'VERIFIED'].includes(record.status)).length,
  };

  function exportRecords() {
    const rows = [
      ['Request ID', 'Description', 'Department', 'Value (UGX)', 'Approval Date', 'Procurement Method', 'Status'],
      ...filtered.map((record) => [
        requestCode(record.id), record.title, record.department_name || '', amountFor(record) ?? '',
        amountDate(approvalDates[record.id]), record.procurement_method_display || '', statusLabel(record.status),
      ]),
    ];
    const csv = rows.map((row) => row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'approved-requisitions.csv';
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function resetFilters() {
    setSearch(''); setDepartmentFilter('all'); setValueFilter('all'); setStatusFilter('all'); setPage(1);
  }

  function openMethodDialog(record: RequisitionRecord) {
    setMethodRecord(record);
  }

  const detailRecord = records.find((record) => record.id === detailRecordId) ?? null;

  if (showEvaluation) return <SupplierEvaluationPage onBack={() => setShowEvaluation(false)} />;
  if (showQuotations) return <SupplierQuotationsPage onBack={() => setShowQuotations(false)} onOpenEvaluation={() => setShowEvaluation(true)} />;

  if (detailRecord) {
    return <DashboardPageLayout eyebrow="Procurement / Requisitions / Review" title="Requisition details" description="Review the request, its items, and approval progress." className="procurement-requisitions" showHeader={false}>
      <ProcurementRequisitionDetail record={detailRecord} onBack={() => setDetailRecordId(null)} onAssign={() => setMethodRecord(detailRecord)} />
      {methodRecord && <ProcurementMethodAssignment record={methodRecord} rules={rules} onClose={() => setMethodRecord(null)} />}
    </DashboardPageLayout>;
  }

  return <DashboardPageLayout eyebrow="Home / Requisitions / Approved Requisitions" title="Approved Requisitions" description="Review approved requisitions and assign the sourcing method defined by configured value bands." className="procurement-requisitions" controls={<button type="button" onClick={exportRecords} className="inline-flex items-center gap-2 rounded-lg border border-line bg-panel px-3 py-2 text-xs font-semibold text-content hover:bg-surface"><LuDownload size={14}/>Export</button>}>
    <div role="note" className="rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-[10px] text-sky-800 dark:border-sky-900 dark:bg-sky-950/30 dark:text-sky-200">Sample requisition data is displayed for design review. Changes are not connected to the live system.</div>
    <section className="grid grid-cols-2 gap-3 xl:grid-cols-4" aria-label="Requisition status summary">
      <SummaryCard title="Approved Requisitions" value={approved} tone="violet" icon={<LuFileText size={20}/>}/>
      <SummaryCard title="Awaiting Method" value={awaitingMethod} tone="green" icon={<LuShoppingCart size={21}/>}/>
      <SummaryCard title="Under Procurement" value={underProcurement} tone="amber" icon={<LuLayers size={21}/>}/>
      <SummaryCard title="Processed" value={processed} tone="blue" icon={<LuCircleCheck size={21}/>}/>
    </section>

    <section className="overflow-hidden rounded-xl border border-line bg-panel shadow-sm">
      <nav className="grid grid-cols-5 gap-1 border-b border-line bg-surface/30 p-2 sm:grid-cols-10" aria-label="Procurement workflow">
        {workflowStages.map((stage, index) => stage === 'Quotations'
          ? <button key={stage} type="button" onClick={() => setShowQuotations(true)} className="rounded-full bg-surface px-2 py-1.5 text-center text-[9px] font-semibold text-muted transition-colors hover:bg-accent hover:text-white">{stage}</button>
          : stage === 'Evaluation'
            ? <button key={stage} type="button" onClick={() => setShowEvaluation(true)} className="rounded-full bg-surface px-2 py-1.5 text-center text-[9px] font-semibold text-muted transition-colors hover:bg-accent hover:text-white">{stage}</button>
            : <span key={stage} aria-current={index === 0 ? 'step' : undefined} className={`rounded-full px-2 py-1.5 text-center text-[9px] font-semibold ${index === 0 ? 'bg-sky-500 text-white' : 'bg-surface text-muted'}`}>{stage}</span>)}
      </nav>
      <div className="flex gap-1 overflow-x-auto border-b border-line px-3 pt-2" role="tablist" aria-label="Requisition status">
        {tabs.map((tab) => <button key={tab} type="button" role="tab" aria-selected={activeTab === tab} className={`shrink-0 border-b-2 px-3 py-3 text-xs font-semibold transition-colors ${activeTab === tab ? 'border-accent text-accent' : 'border-transparent text-muted hover:text-content'}`} onClick={() => {setActiveTab(tab);setPage(1);}}>{tab} <span className="ml-1 text-[10px]">({counts[tab]})</span></button>)}
      </div>
      <div className="flex flex-wrap items-end gap-2 border-b border-line bg-surface/60 p-3">
        <label className="flex h-9 min-w-[190px] flex-1 items-center gap-2 rounded-lg border border-line bg-panel px-2.5 text-muted"><LuSearch size={14}/><input className="min-w-0 flex-1 bg-transparent text-xs text-content outline-none placeholder:text-muted" value={search} onChange={(event) => {setSearch(event.target.value);setPage(1);}} placeholder="Search by reference, description…" aria-label="Search requisitions"/></label>
        <button type="button" aria-expanded={filtersOpen} onClick={() => setFiltersOpen((open) => !open)} className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-line bg-panel px-3 text-xs font-semibold text-muted hover:text-content"><LuFilter size={13}/>Filters</button>
        {filtersOpen && <>
          <label className="grid min-w-[145px] flex-1 gap-1 text-[9px] font-semibold text-muted"><span>Department</span><select className="h-9 rounded-lg border border-line bg-panel px-2 text-xs font-normal text-content" value={departmentFilter} onChange={(event) => {setDepartmentFilter(event.target.value);setPage(1);}}><option value="all">All Departments</option>{departments.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
          <label className="grid min-w-[145px] flex-1 gap-1 text-[9px] font-semibold text-muted"><span>Value Range</span><select className="h-9 rounded-lg border border-line bg-panel px-2 text-xs font-normal text-content" value={valueFilter} onChange={(event) => {setValueFilter(event.target.value);setPage(1);}}><option value="all">All</option>{rules.map((rule) => <option key={rule.id} value={String(rule.id)}>{rule.name} · {rangeLabel(rule)}</option>)}</select></label>
          <label className="grid min-w-[145px] flex-1 gap-1 text-[9px] font-semibold text-muted"><span>Status</span><select className="h-9 rounded-lg border border-line bg-panel px-2 text-xs font-normal text-content" value={statusFilter} onChange={(event) => {setStatusFilter(event.target.value);setPage(1);}}><option value="all">All statuses</option>{[...new Set(records.map((record) => record.status))].sort().map((status) => <option key={status} value={status}>{statusLabel(status)}</option>)}</select></label>
          <button type="button" className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-line bg-panel px-3 text-xs font-semibold text-muted hover:text-content" onClick={resetFilters}><LuRotateCcw size={13}/>Reset</button>
        </>}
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
                <td className="whitespace-nowrap px-3 py-3"><button type="button" className="font-semibold text-accent underline-offset-2 hover:underline" onClick={() => setDetailRecordId(record.id)}>{requestCode(record.id)}</button></td>
                <td className="max-w-[220px] px-3 py-3"><span className="block truncate font-medium text-content" title={record.title}>{record.title || 'Purchase requisition'}</span><span className="mt-0.5 block text-[10px] text-muted">{record.items.length} item{record.items.length === 1 ? '' : 's'}</span></td>
                <td className="px-3 py-3 text-content">{record.department_name || '—'}</td>
                <td className="whitespace-nowrap px-3 py-3 font-medium text-content">{amount == null ? 'Not priced' : currency.format(amount)}</td>
                <td className="whitespace-nowrap px-3 py-3 text-muted">{amountDate(approvalDates[record.id])}</td>
                <td className="px-3 py-3 text-muted">{rule?.procurement_method_display || 'Not assigned'}</td>
                <td className="px-3 py-3"><span className={`inline-flex whitespace-nowrap rounded-full px-2 py-1 text-[9px] font-semibold ${record.status === 'APPROVED' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200' : ['RETURNED_FOR_REVISION','REJECTED'].includes(record.status) ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-200' : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200'}`}>{statusLabel(record.status)}</span></td>
                <td className="whitespace-nowrap px-3 py-3">{awaitingAssignment ? <button type="button" className="rounded-md border border-accent px-2.5 py-1.5 text-[10px] font-semibold text-accent hover:bg-accent/10" onClick={() => openMethodDialog(record)}>Assign Method</button> : <button type="button" className="rounded-md border border-line px-2.5 py-1.5 text-[10px] font-semibold text-content hover:bg-surface" onClick={() => setDetailRecordId(record.id)}>View</button>}{rule && <span className="sr-only">Suggested rule: {rule.name}</span>}</td>
              </tr>;
            })}
            {!visible.length && <tr><td colSpan={8} className="px-4 py-12 text-center text-sm text-muted">No requisitions match this view.</td></tr>}
          </tbody>
        </table>
      </div>
      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-surface/40 px-4 py-3 text-[10px] text-muted"><span>Showing {filtered.length ? (activePage - 1) * PAGE_SIZE + 1 : 0}–{Math.min(activePage * PAGE_SIZE, filtered.length)} of {filtered.length} requisitions</span><div className="flex items-center gap-1"><button type="button" aria-label="Previous page" disabled={activePage <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))} className="grid size-8 place-items-center rounded-lg border border-line bg-panel text-content disabled:opacity-40"><LuChevronLeft size={15}/></button>{Array.from({ length: Math.min(5, pageCount) }, (_, index) => {const number = Math.min(Math.max(1, activePage - 2) + index, pageCount);return <button key={number} type="button" aria-current={number === activePage ? 'page' : undefined} onClick={() => setPage(number)} className={`grid size-8 place-items-center rounded-lg border text-[10px] font-semibold ${number === activePage ? 'border-accent bg-accent text-white' : 'border-line bg-panel text-content hover:bg-surface'}`}>{number}</button>;})}<button type="button" aria-label="Next page" disabled={activePage >= pageCount} onClick={() => setPage((current) => Math.min(pageCount, current + 1))} className="grid size-8 place-items-center rounded-lg border border-line bg-panel text-content disabled:opacity-40"><LuChevronRight size={15}/></button></div></footer>
    </section>

    {methodRecord && <ProcurementMethodAssignment record={methodRecord} rules={rules} onClose={() => setMethodRecord(null)} />}
  </DashboardPageLayout>;
}

function SummaryCard({title,value,tone,icon}:{title:string;value:number|string;tone:'violet'|'green'|'amber'|'blue';icon:ReactNode}) {
  const tones = { violet: 'bg-violet-100 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300', green: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300', amber: 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300', blue: 'bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300' };
  return <article className="flex min-w-0 items-center gap-3 rounded-xl border border-line bg-panel p-3 shadow-sm sm:gap-4 sm:p-4"><span className={`grid size-10 shrink-0 place-items-center rounded-lg ${tones[tone]}`}>{icon}</span><div className="min-w-0"><h2 className="m-0 truncate text-[10px] font-semibold text-muted sm:text-xs">{title}</h2><strong className="mt-1 block text-xl font-bold leading-none text-content sm:text-2xl">{value}</strong></div></article>;
}
