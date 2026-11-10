import { useEffect, useMemo, useState } from 'react';
import { LuChevronLeft, LuChevronRight, LuDownload, LuEllipsis, LuEye, LuFilter, LuPlus, LuRotateCcw, LuSearch } from 'react-icons/lu';
import type { ProcurementRuleRecord } from '../api/configuration/procurementRules.ts';
import type { RequisitionApprovalHistory, RequisitionRecord } from '../api/requisitions/requisitions.ts';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import { requestCode } from '../utils/recordCodes.ts';
import { ProcurementRequisitionDetail } from './procurement/ProcurementRequisitionDetail.tsx';
import { ProcurementMethodAssignment } from './procurement/ProcurementMethodAssignment.tsx';
import { SupplierQuotationsPage } from './procurement/SupplierQuotationsPage.tsx';
import { SupplierEvaluationPage } from './procurement/SupplierEvaluationPage.tsx';
import { requisitionsApi } from '../api/requisitions/requisitions.ts';
import { procurementRulesApi } from '../api/configuration/procurementRules.ts';
import { solicitationsApi, type SolicitationRecord } from '../api/procurement/solicitations.ts';
import type { Navigate } from '../types';

type RequisitionTab = 'All' | 'Pending' | 'Approved' | 'Rejected';
const PAGE_SIZE = 5;
const currency = new Intl.NumberFormat('en-UG', { style: 'currency', currency: 'UGX', maximumFractionDigits: 0 });
const tabs: RequisitionTab[] = ['All', 'Pending', 'Approved', 'Rejected'];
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
    APPROVED: 'Approved', RECEIVED: 'Received', DELIVERED: 'Delivered', VERIFIED: 'Processed', SUBMITTED: 'Pending',
    RETURNED_FOR_REVISION: 'Returned', REJECTED: 'Rejected', DISPUTED: 'Delivery issue', SUBMITTED: 'In approval',
  };
  return labels[status] ?? status.replaceAll('_', ' ').toLocaleLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function ProcurementRequisitionsPage({ onNavigate, initialWorkflowStage }: { onNavigate?: Navigate; initialWorkflowStage?: string } = {}) {
  const [records, setRecords] = useState<RequisitionRecord[]>([]);
  const [rules, setRules] = useState<ProcurementRuleRecord[]>([]);
  const [solicitations, setSolicitations] = useState<SolicitationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [rulesError, setRulesError] = useState('');
  const [revision, setRevision] = useState(0);
  const [activeTab, setActiveTab] = useState<RequisitionTab>('All');
  const [search, setSearch] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [departmentFilter, setDepartmentFilter] = useState('all');
  const [valueFilter, setValueFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [methodRecord, setMethodRecord] = useState<RequisitionRecord | null>(null);
  const [detailRecordId, setDetailRecordId] = useState<number | null>(null);
  const [showQuotations, setShowQuotations] = useState(initialWorkflowStage === 'Quotations');
  const [showEvaluation, setShowEvaluation] = useState(false);
  const [activeWorkflowStage, setActiveWorkflowStage] = useState(initialWorkflowStage ?? 'Requisition');
  const [workflowStagePreview, setWorkflowStagePreview] = useState<string | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [detailRecordData, setDetailRecordData] = useState<RequisitionRecord | null>(null);
  const [approvalHistory, setApprovalHistory] = useState<RequisitionApprovalHistory | null>(null);
  const [methodMessage, setMethodMessage] = useState('');
  const [actionMenuId, setActionMenuId] = useState<number | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    setRulesError('');
    const requisitionsTask = requisitionsApi.listAll(controller.signal).then((items) => {
      if (!controller.signal.aborted) setRecords(items);
    }).catch((reason: unknown) => {
      if (!controller.signal.aborted) {
        setRecords([]);
        setError(reason instanceof Error ? reason.message : 'Approved requisitions could not be loaded.');
      }
    });
    const rulesTask = procurementRulesApi.listActive(controller.signal).then((items) => {
      if (!controller.signal.aborted) setRules(items.filter((item) => item.is_active));
    }).catch((reason: unknown) => {
      if (!controller.signal.aborted) {
        setRules([]);
        setRulesError(reason instanceof Error ? reason.message : 'Procurement rules could not be loaded.');
      }
    });
    const solicitationsTask = solicitationsApi.list(controller.signal).then((items) => {
      if (!controller.signal.aborted) setSolicitations(items);
    }).catch(() => {
      if (!controller.signal.aborted) {
        setSolicitations([]);
      }
    });
    void Promise.all([requisitionsTask, rulesTask, solicitationsTask]).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [revision]);

  useEffect(() => {
    const changed = (event: Event) => {
      const path = (event as CustomEvent<{ path?: string }>).detail?.path ?? '';
      if (path.startsWith('/api/requisitions/') || path.startsWith('/api/procurement-rules/')) setRevision((value) => value + 1);
    };
    window.addEventListener('greenhill:records-changed', changed);
    return () => window.removeEventListener('greenhill:records-changed', changed);
  }, []);

  useEffect(() => {
    if (detailRecordId == null) {
      setDetailRecordData(null);
      setApprovalHistory(null);
      setDetailError('');
      return;
    }
    const controller = new AbortController();
    setDetailLoading(true);
    setDetailError('');
    setDetailRecordData(null);
    setApprovalHistory(null);
    const [detailTask, historyTask] = [
      requisitionsApi.getVisible(detailRecordId, controller.signal),
      requisitionsApi.approvalHistory(detailRecordId, controller.signal),
    ];
    void Promise.allSettled([detailTask, historyTask] as const).then(([detail, history]) => {
      if (controller.signal.aborted) return;
      if (detail.status === 'fulfilled') setDetailRecordData(detail.value);
      else setDetailError(detail.reason instanceof Error ? detail.reason.message : 'Requisition details could not be loaded.');
      if (history.status === 'fulfilled') setApprovalHistory(history.value);
    }).finally(() => { if (!controller.signal.aborted) setDetailLoading(false); });
    return () => controller.abort();
  }, [detailRecordId, revision]);
  const approvalDates: Record<number, string> = {};

  const solicitationByRequisition = useMemo(() => new Map(solicitations.map((item) => [item.requisition, item])), [solicitations]);
  const hasMethod = (record: RequisitionRecord) => Boolean(record.procurement_rule || record.procurement_method_display || solicitationByRequisition.has(record.id));
  const departments = [...new Map(records.filter((record) => record.department != null).map((record) => [String(record.department), record.department_name || `Department ${record.department}`]))];
  const tabRecords = useMemo(() => {
    switch (activeTab) {
      case 'Pending': return records.filter((record) => ['SUBMITTED', 'DRAFT', 'PENDING'].includes(record.status));
      case 'Approved': return records.filter((record) => ['APPROVED', 'RECEIVED', 'DELIVERED', 'VERIFIED'].includes(record.status));
      case 'Rejected': return records.filter((record) => ['REJECTED', 'RETURNED_FOR_REVISION'].includes(record.status));
      default: return records;
    }
  }, [activeTab, records, solicitationByRequisition]);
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
  const counts: Record<RequisitionTab, number | string> = {
    All: records.length,
    Pending: records.filter((record) => ['SUBMITTED', 'DRAFT', 'PENDING'].includes(record.status)).length,
    Approved: records.filter((record) => ['APPROVED', 'RECEIVED', 'DELIVERED', 'VERIFIED'].includes(record.status)).length,
    Rejected: records.filter((record) => ['REJECTED', 'RETURNED_FOR_REVISION'].includes(record.status)).length,
  };

  function exportRecords() {
    const rows = [
      ['Request ID', 'Description', 'Department', 'Value (UGX)', 'Approval Date', 'Procurement Method', 'Status'],
      ...filtered.map((record) => [
        requestCode(record.id), record.title, record.department_name || '', amountFor(record) ?? '',
        amountDate(approvalDates[record.id]), solicitationByRequisition.get(record.id)?.kind || record.procurement_method_display || '', statusLabel(record.status),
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
    setMethodMessage('');
    setMethodRecord(record);
  }

  function handleSourcingComplete(solicitation: SolicitationRecord) {
    setMethodRecord(null);
    setRevision((value) => value + 1);
    const sent = solicitation.invitations?.filter((invitation) => invitation.delivery_status === 'SENT').length;
    const failed = solicitation.invitations?.filter((invitation) => invitation.delivery_status === 'FAILED').length;
    const deliverySummary = sent == null || failed == null ? '' : ` ${sent} invitation${sent === 1 ? '' : 's'} sent; ${failed} failed.`;
    setMethodMessage(`${solicitation.kind} for ${requestCode(solicitation.requisition)} was published.${deliverySummary}`);
  }

  function selectWorkflowStage(stage: string) {
    setActiveWorkflowStage(stage);
    setWorkflowStagePreview(null);
    if (stage === 'Requisition') {
      setShowQuotations(false);
      setShowEvaluation(false);
      setActiveTab('All');
    } else if (stage === 'Method') {
      setShowQuotations(false);
      setShowEvaluation(false);
      setActiveTab('Approved');
    } else if (stage === 'Quotations') {
      setShowEvaluation(false);
      setShowQuotations(true);
    } else if (stage === 'Evaluation') {
      setShowQuotations(false);
      setShowEvaluation(true);
    } else if (stage === 'Sourcing' && onNavigate) {
      onNavigate('Sourcing & RFQs');
    } else if (stage === 'Committee' && onNavigate) {
      onNavigate('Bid Evaluation');
    } else if (stage === 'Award' && onNavigate) {
      onNavigate('Bid Evaluation');
    } else if (stage === 'PO' && onNavigate) {
      onNavigate('Purchase Orders');
    } else if ((stage === 'Delivery' || stage === 'GRN') && onNavigate) {
      onNavigate('Purchase Order Tracking');
    } else {
      setShowQuotations(false);
      setShowEvaluation(false);
      setWorkflowStagePreview(stage);
    }
  }

  const detailRecord = detailRecordData ?? records.find((record) => record.id === detailRecordId) ?? null;

  if (workflowStagePreview) return <DashboardPageLayout eyebrow={`Home / Procurement / ${workflowStagePreview}`} title={`${workflowStagePreview} workspace`} description={`Review procurement records at the ${workflowStagePreview} stage.`} className="procurement-requisitions">
    <section className="rounded-xl border border-line bg-panel p-5 shadow-sm">
      <h2 className="m-0 text-base font-bold text-content">{workflowStagePreview}</h2>
      <p className="mb-4 mt-2 text-sm text-muted">Records and actions for this stage are not available from the current backend APIs.</p>
      <button type="button" onClick={() => selectWorkflowStage('Requisition')} className="rounded-lg bg-accent px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-accent/85">Back to requisitions</button>
    </section>
  </DashboardPageLayout>;

  if (showEvaluation) return <SupplierEvaluationPage onNavigateStage={selectWorkflowStage} onBack={() => {
    setShowEvaluation(false);
    setActiveWorkflowStage(showQuotations ? 'Quotations' : 'Requisition');
  }} />;
  if (showQuotations) return <SupplierQuotationsPage requisitionView onBack={() => {
    setShowQuotations(false);
    setActiveWorkflowStage('Requisition');
  }} onNavigateStage={selectWorkflowStage} />;

  if (detailRecord) {
    return <DashboardPageLayout eyebrow="Procurement / Requisitions / Review" title="Requisition details" description="Review the request, its items, and approval progress." className="procurement-requisitions" showHeader={false}>
      {detailLoading && !detailRecordData ? <div role="status" className="rounded-lg border border-line bg-panel p-4 text-sm text-muted">Loading requisition details…</div> : null}
      {detailError && <div role="alert" className="mb-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[10px] text-rose-800">{detailError}</div>}
      {methodMessage && <div role="status" className="mb-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-[10px] text-emerald-900">{methodMessage}</div>}
      <ProcurementRequisitionDetail record={detailRecord} solicitation={solicitationByRequisition.get(detailRecord.id)} history={approvalHistory} historyLoading={detailLoading} historyError={detailError} onBack={() => setDetailRecordId(null)} onAssign={() => setMethodRecord(detailRecord)} />
      {methodRecord && <ProcurementMethodAssignment record={methodRecord} rules={rules} existingSolicitation={solicitationByRequisition.get(methodRecord.id)} onClose={() => setMethodRecord(null)} onComplete={handleSourcingComplete} />}
    </DashboardPageLayout>;
  }

  return <DashboardPageLayout eyebrow="Home / Procurement / Requisitions" title="Purchase Requests" description="Create and manage purchase requests." className="procurement-requisitions" controls={<div className="flex flex-wrap items-center gap-2">{onNavigate && <button type="button" onClick={() => onNavigate('Create Requisition')} className="inline-flex items-center gap-2 rounded-lg bg-emerald-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800"><LuPlus size={14}/>New Request</button>}<button type="button" onClick={exportRecords} className="inline-flex items-center gap-2 rounded-lg border border-line bg-panel px-3 py-2 text-xs font-semibold text-content hover:bg-surface"><LuDownload size={14}/>Export</button></div>}>
    {error ? <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[10px] text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200">{error}<button type="button" className="ml-3 underline" onClick={() => setRevision((value) => value + 1)}>Retry</button></div> : <div role="note" className="rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-[10px] text-sky-800 dark:border-sky-900 dark:bg-sky-950/30 dark:text-sky-200">{loading ? 'Loading requisitions…' : `${records.length} purchase request${records.length === 1 ? '' : 's'} loaded.`}</div>}
    {rulesError && <div role="status" className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[10px] text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">Procurement rules unavailable: {rulesError}<button type="button" className="ml-3 underline" onClick={() => setRevision((value) => value + 1)}>Retry</button></div>}
    {methodMessage && <div role="status" className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[10px] text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">{methodMessage}</div>}
    <section className="overflow-hidden rounded-xl border border-line bg-panel shadow-sm">
      <div className="flex gap-1 overflow-x-auto px-3 pt-2" role="tablist" aria-label="Requisition status">
        {tabs.map((tab) => <button key={tab} type="button" role="tab" aria-selected={activeTab === tab} className={`shrink-0 rounded-full border px-4 py-2 text-xs font-semibold transition-colors ${activeTab === tab ? 'border-emerald-900 bg-emerald-900 text-white' : 'border-line bg-panel text-content hover:border-emerald-800'}`} onClick={() => {setActiveTab(tab);setPage(1);}}>{tab} <span className="ml-1 text-[10px]">({counts[tab]})</span></button>)}
      </div>
      <div className="flex flex-wrap items-center gap-2 border-b border-line bg-panel p-3">
        <label className="flex h-9 min-w-[190px] flex-1 items-center gap-2 rounded-lg border border-line bg-panel px-2.5 text-muted"><LuSearch size={14}/><input className="min-w-0 flex-1 bg-transparent text-xs text-content outline-none placeholder:text-muted" value={search} onChange={(event) => {setSearch(event.target.value);setPage(1);}} placeholder="Search by reference, description…" aria-label="Search requisitions"/></label>
        <label className="sr-only" htmlFor="requisition-department-filter">Department</label><select id="requisition-department-filter" className="h-9 min-w-[180px] rounded-lg border border-line bg-panel px-3 text-xs text-content" value={departmentFilter} onChange={(event) => {setDepartmentFilter(event.target.value);setPage(1);}}><option value="all">All Departments</option>{departments.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select>
        <button type="button" aria-expanded={filtersOpen} onClick={() => setFiltersOpen((open) => !open)} className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-line bg-panel px-3 text-xs font-semibold text-muted hover:text-content"><LuFilter size={13}/>Filters</button>
        {filtersOpen && <>
          <label className="grid min-w-[145px] flex-1 gap-1 text-[9px] font-semibold text-muted"><span>Value Range</span><select className="h-9 rounded-lg border border-line bg-panel px-2 text-xs font-normal text-content" value={valueFilter} onChange={(event) => {setValueFilter(event.target.value);setPage(1);}}><option value="all">All</option>{rules.map((rule) => <option key={rule.id} value={String(rule.id)}>{rule.name} · {rangeLabel(rule)}</option>)}</select></label>
          <label className="grid min-w-[145px] flex-1 gap-1 text-[9px] font-semibold text-muted"><span>Status</span><select className="h-9 rounded-lg border border-line bg-panel px-2 text-xs font-normal text-content" value={statusFilter} onChange={(event) => {setStatusFilter(event.target.value);setPage(1);}}><option value="all">All statuses</option>{[...new Set(records.map((record) => record.status))].sort().map((status) => <option key={status} value={status}>{statusLabel(status)}</option>)}</select></label>
          <button type="button" className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-line bg-panel px-3 text-xs font-semibold text-muted hover:text-content" onClick={resetFilters}><LuRotateCcw size={13}/>Reset</button>
        </>}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-left text-xs">
          <thead className="bg-surface text-[10px] text-muted"><tr><th className="w-10 px-3 py-3"><input type="checkbox" aria-label="Select visible requests" disabled className="size-4 accent-accent"/></th>{['Request #','Item / Description','Amount','Department','Status','Date','Action'].map((heading) => <th key={heading} className="px-3 py-3 font-semibold">{heading}</th>)}</tr></thead>
          <tbody className="divide-y divide-line">
            {visible.map((record) => {
              const amount = amountFor(record);
              const rule = rules.find((candidate) => matchesRule(amount, candidate));
              const awaitingAssignment = record.status === 'APPROVED' && !hasMethod(record);
              return <tr key={record.id} className="transition-colors hover:bg-surface/60">
                <td className="px-3 py-3"><input type="checkbox" aria-label={`Select ${requestCode(record.id)}`} disabled className="size-4 accent-accent"/></td>
                <td className="whitespace-nowrap px-3 py-3"><button type="button" className="font-semibold text-content hover:text-accent" onClick={() => setDetailRecordId(record.id)}>{requestCode(record.id)}</button></td>
                <td className="max-w-[260px] px-3 py-3"><span className="block truncate font-medium text-content" title={record.title}>{record.items[0]?.item_name || record.items[0]?.catalogue_item_name || record.items[0]?.custom_name || record.title || 'Purchase requisition'}</span>{record.items.length > 1 && <span className="mt-0.5 block text-[10px] text-muted">+ {record.items.length - 1} more item{record.items.length === 2 ? '' : 's'}</span>}</td>
                <td className="whitespace-nowrap px-3 py-3 font-medium text-content">{amount == null ? '—' : currency.format(amount)}</td>
                <td className="px-3 py-3 text-content">{record.department_name || '—'}</td>
                <td className="px-3 py-3"><span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-semibold ${['APPROVED','RECEIVED','DELIVERED','VERIFIED'].includes(record.status) ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200' : ['REJECTED','RETURNED_FOR_REVISION'].includes(record.status) ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-200' : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-200'}`}>{statusLabel(record.status)}</span></td>
                <td className="whitespace-nowrap px-3 py-3 text-content">{amountDate(record.created_at)}</td>
                <td className="whitespace-nowrap px-3 py-3"><div className="relative flex items-center gap-1"><button type="button" aria-label={`View ${requestCode(record.id)}`} title="View details" className="grid size-8 place-items-center rounded-md border border-line text-content hover:bg-surface" onClick={() => setDetailRecordId(record.id)}><LuEye size={14}/></button><button type="button" aria-label={`More actions for ${requestCode(record.id)}`} aria-expanded={actionMenuId === record.id} className="grid size-8 place-items-center rounded-md border border-line text-content hover:bg-surface" onClick={() => setActionMenuId((current) => current === record.id ? null : record.id)}><LuEllipsis size={15}/></button>{actionMenuId === record.id && <div className="absolute right-0 top-9 z-20 min-w-44 rounded-lg border border-line bg-panel p-1 shadow-lg"><button type="button" className="w-full rounded-md px-3 py-2 text-left text-xs hover:bg-surface" onClick={() => { setActionMenuId(null); setDetailRecordId(record.id); }}>View details</button>{awaitingAssignment && <button type="button" className="w-full rounded-md px-3 py-2 text-left text-xs hover:bg-surface" onClick={() => { setActionMenuId(null); openMethodDialog(record); }}>Choose method &amp; source</button>}</div>}{rule && <span className="sr-only">Suggested rule: {rule.name}</span>}</div></td>
              </tr>;
            })}
            {!visible.length && <tr><td colSpan={8} className="px-4 py-12 text-center text-sm text-muted">{loading ? 'Loading requisitions…' : 'No requests match this view.'}</td></tr>}
          </tbody>
        </table>
      </div>
      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-surface/40 px-4 py-3 text-[10px] text-muted"><span>Showing {filtered.length ? (activePage - 1) * PAGE_SIZE + 1 : 0}–{Math.min(activePage * PAGE_SIZE, filtered.length)} of {filtered.length} requisitions</span><div className="flex items-center gap-1"><button type="button" aria-label="Previous page" disabled={activePage <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))} className="grid size-8 place-items-center rounded-lg border border-line bg-panel text-content disabled:opacity-40"><LuChevronLeft size={15}/></button>{Array.from({ length: Math.min(5, pageCount) }, (_, index) => {const number = Math.min(Math.max(1, activePage - 2) + index, pageCount);return <button key={number} type="button" aria-current={number === activePage ? 'page' : undefined} onClick={() => setPage(number)} className={`grid size-8 place-items-center rounded-lg border text-[10px] font-semibold ${number === activePage ? 'border-accent bg-accent text-white' : 'border-line bg-panel text-content hover:bg-surface'}`}>{number}</button>;})}<button type="button" aria-label="Next page" disabled={activePage >= pageCount} onClick={() => setPage((current) => Math.min(pageCount, current + 1))} className="grid size-8 place-items-center rounded-lg border border-line bg-panel text-content disabled:opacity-40"><LuChevronRight size={15}/></button></div></footer>
    </section>

    {methodRecord && <ProcurementMethodAssignment record={methodRecord} rules={rules} existingSolicitation={solicitationByRequisition.get(methodRecord.id)} onClose={() => setMethodRecord(null)} onComplete={handleSourcingComplete} />}
  </DashboardPageLayout>;
}
