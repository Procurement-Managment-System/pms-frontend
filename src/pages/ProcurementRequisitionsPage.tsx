import { csvCell } from '../api/reports/spreadsheetCells.ts';
import { WorkActivitySummary, WorkActivityFilter, useWorkActivityFilter } from '../components/shared/WorkActivity.tsx';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { LuDownload, LuEye, LuFilter, LuRotateCcw } from 'react-icons/lu';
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
import { formatDate, formatMoney } from '../lib/format/index.ts';
import { requisitionStatus } from '../lib/status/index.ts';
import { StatusBadge } from '../components/status/StatusBadge.tsx';
import { DataTable } from '../components/data/index.ts';
import { Button, IconButton, SearchInput, Select } from '../design-system/ui/index.ts';
import { requisitionAmount } from '../lib/requisitions/index.ts';

const PAGE_SIZE = 20;

function sourcingStage(status: string) {
  const text = status.replaceAll('_', ' ').toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function rangeLabel(rule: ProcurementRuleRecord) {
  const min = Number(rule.min_amount);
  const max = rule.max_amount == null ? null : Number(rule.max_amount);
  const from = formatMoney(Number.isFinite(min) ? min : 0);
  return max == null || !Number.isFinite(max) ? `From ${from}` : `${from} – ${formatMoney(max)}`;
}

function matchesRule(value: number | null, rule: ProcurementRuleRecord) {
  if (value == null) return false;
  const min = Number(rule.min_amount);
  const max = rule.max_amount == null ? null : Number(rule.max_amount);
  return value >= min && (max == null || value <= max);
}

export function ProcurementRequisitionsPage({ onNavigate, onNavigateStage, initialWorkflowStage }: { onNavigate?: Navigate; onNavigateStage?: (stage: string) => void; initialWorkflowStage?: string } = {}) {
  const [records, setRecords] = useState<RequisitionRecord[]>([]);
  const activity = useWorkActivityFilter(records);
  const [rules, setRules] = useState<ProcurementRuleRecord[]>([]);
  const [solicitations, setSolicitations] = useState<SolicitationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [rulesError, setRulesError] = useState('');
  const [revision, setRevision] = useState(0);
  const [search, setSearch] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [departmentFilter, setDepartmentFilter] = useState('all');
  const [valueFilter, setValueFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [methodRecord, setMethodRecord] = useState<RequisitionRecord | null>(null);
  const [detailRecordId, setDetailRecordId] = useState<number | null>(null);
  const [showQuotations, setShowQuotations] = useState(initialWorkflowStage === 'Quotations');
  const [showEvaluation, setShowEvaluation] = useState(false);
  const [workflowStagePreview, setWorkflowStagePreview] = useState<string | null>(null);
  const [detailErrorState, setDetailError] = useState<{ id: number; message: string } | null>(null);
  const [detailRecordData, setDetailRecordData] = useState<{ id: number; value: RequisitionRecord } | null>(null);
  const [approvalHistoryState, setApprovalHistory] = useState<{ id: number; value: RequisitionApprovalHistory } | null>(null);
  const [methodMessage, setMethodMessage] = useState('');
  const [publishedDocument, setPublishedDocument] = useState<SolicitationRecord | null>(null);
  const [retryingInvites, setRetryingInvites] = useState(false);
  const [exporting, setExporting] = useState(false);

  const refresh = useCallback(() => {
    setLoading(true);
    setError('');
    setRulesError('');
    setRevision((value) => value + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const requisitionsTask = requisitionsApi.listApproved(controller.signal).then((items) => {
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
      if (path.startsWith('/api/requisitions/') || path.startsWith('/api/procurement-rules/')) refresh();
    };
    window.addEventListener('greenhill:records-changed', changed);
    return () => window.removeEventListener('greenhill:records-changed', changed);
  }, [refresh]);

  useEffect(() => {
    if (detailRecordId == null) return;
    const controller = new AbortController();
    const [detailTask, historyTask] = [
      requisitionsApi.getVisible(detailRecordId, controller.signal),
      requisitionsApi.approvalHistory(detailRecordId, controller.signal),
    ];
    void Promise.allSettled([detailTask, historyTask] as const).then(([detail, history]) => {
      if (controller.signal.aborted) return;
      if (detail.status === 'fulfilled') setDetailRecordData({ id: detailRecordId, value: detail.value });
      else setDetailError({ id: detailRecordId, message: detail.reason instanceof Error ? detail.reason.message : 'Requisition details could not be loaded.' });
      if (history.status === 'fulfilled') setApprovalHistory({ id: detailRecordId, value: history.value });
    });
    return () => controller.abort();
  }, [detailRecordId, revision]);

  const solicitationByRequisition = useMemo(() => new Map(solicitations.flatMap((item) => (item.requisition_ids || [item.requisition]).map(id => [id, item] as const))), [solicitations]);
  const departments = [...new Map(records.filter((record) => record.department != null).map((record) => [String(record.department), record.department_name || `Department ${record.department}`]))];
  const filtered = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return records.filter((record) => {
      if (!activity.matches(record)) return false;
      const amount = requisitionAmount(record);
      const matchingRule = rules.find((rule) => matchesRule(amount, rule));
      const valueMatches = valueFilter === 'all' || String(matchingRule?.id ?? '') === valueFilter;
      const departmentMatches = departmentFilter === 'all' || String(record.department ?? '') === departmentFilter;
      const itemText = record.items.map((item) => item.item_name || item.catalogue_item_name || item.custom_name || '').join(' ');
      const requestId = requestCode(record.id);
      const searchMatches = !query || [requestId, String(record.id), record.title, record.department_name || '', itemText].join(' ').toLocaleLowerCase().includes(query);
      return valueMatches && departmentMatches && searchMatches;
    }).sort((left, right) => {
      const leftReceived = left.submitted_at || left.created_at;
      const rightReceived = right.submitted_at || right.created_at;
      const receivedDifference = Date.parse(rightReceived ?? '') - Date.parse(leftReceived ?? '');
      return (Number.isNaN(receivedDifference) ? 0 : receivedDifference) || right.id - left.id;
    });
  }, [activity.matches, departmentFilter, records, rules, search, valueFilter]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const activePage = Math.min(page, pageCount);
  const visible = filtered.slice((activePage - 1) * PAGE_SIZE, activePage * PAGE_SIZE);
  async function exportRecords() {
    setExporting(true);
    const approvalDates: Record<number, string> = {};
    // The list doesn't carry the approval date, so read it from each request's approval history.
    const queue = [...filtered];
    const worker = async () => {
      for (let record = queue.shift(); record; record = queue.shift()) {
        try {
          const history = await requisitionsApi.approvalHistory(record.id);
          const approvals = history.history.filter((entry) => entry.action.toLowerCase() === 'approve').map((entry) => entry.timestamp).sort();
          if (approvals.length) approvalDates[record.id] = approvals[approvals.length - 1];
        } catch {
          // Leave the date blank for this row if its history can't be read.
        }
      }
    };
    await Promise.all(Array.from({ length: Math.min(4, queue.length) }, worker));
    setExporting(false);
    const rows = [
      ['Request ID', 'Description', 'Department', 'Value (UGX)', 'Approval Date', 'Procurement Method', 'Status'],
      ...filtered.map((record) => [
        requestCode(record.id), record.title, record.department_name || '', requisitionAmount(record) ?? '',
        formatDate(approvalDates[record.id]), solicitationByRequisition.get(record.id)?.kind || record.procurement_method_display || '', requisitionStatus(record.status).label,
      ]),
    ];
    const csv = rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'approved-requisitions.csv';
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function resetFilters() {
    setSearch(''); setDepartmentFilter('all'); setValueFilter('all'); setPage(1);
  }

  function handleSourcingComplete(solicitation: SolicitationRecord) {
    setMethodRecord(null);
    refresh();
    const sent = solicitation.invitations?.filter((invitation) => invitation.delivery_status === 'SENT').length;
    const failed = solicitation.invitations?.filter((invitation) => invitation.delivery_status === 'FAILED').length;
    if (onNavigate && sent && sent === solicitation.invitations?.length) {
      onNavigate('Sourcing & RFQs');
      return;
    }
    const deliverySummary = sent == null || failed == null ? '' : ` ${sent} invitation${sent === 1 ? '' : 's'} sent; ${failed} failed.`;
    setMethodMessage(`${solicitation.kind} for ${requestCode(solicitation.requisition)} was published.${deliverySummary}`);
    setPublishedDocument(solicitation);
  }

  async function retryFailedInvitations() {
    if (!publishedDocument) return;
    setRetryingInvites(true);
    try {
      await solicitationsApi.retry(publishedDocument.id);
      handleSourcingComplete(await solicitationsApi.get(publishedDocument.id));
    } catch (reason) {
      setMethodMessage(reason instanceof Error ? reason.message : 'Failed invitations could not be retried.');
    } finally {
      setRetryingInvites(false);
    }
  }

  const failedInvitations = publishedDocument?.invitations?.filter((invitation) => invitation.delivery_status === 'FAILED').length ?? 0;
  const publishNotice = methodMessage ? <div role="status" className={`mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border px-3 py-2 text-xs ${failedInvitations ? 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200' : 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200'}`}>
    <span>{methodMessage}</span>
    {failedInvitations > 0 && publishedDocument?.effective_status === 'PUBLISHED' && <button type="button" className="font-semibold underline disabled:opacity-60" disabled={retryingInvites} onClick={() => void retryFailedInvitations()}>{retryingInvites ? 'Retrying…' : 'Retry failed invitations'}</button>}
  </div> : null;

  function selectWorkflowStage(stage: string) {
    setWorkflowStagePreview(null);
    if (stage === 'Requisition') {
      setShowQuotations(false);
      setShowEvaluation(false);
    } else if (stage === 'Method') {
      setShowQuotations(false);
      setShowEvaluation(false);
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
    } else if (stage === 'Award' && onNavigateStage) {
      onNavigateStage('Award');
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

  const currentDetailData = detailRecordId == null || detailRecordData?.id !== detailRecordId ? null : detailRecordData.value;
  const currentApprovalHistory = detailRecordId == null || approvalHistoryState?.id !== detailRecordId ? null : approvalHistoryState.value;
  const detailError = detailRecordId != null && detailErrorState?.id === detailRecordId ? detailErrorState.message : '';
  const detailLoading = detailRecordId != null && currentDetailData == null && !detailError;
  const detailRecord = currentDetailData ?? records.find((record) => record.id === detailRecordId) ?? null;

  if (workflowStagePreview) return <DashboardPageLayout eyebrow={`Home / Procurement / ${workflowStagePreview}`} title={`${workflowStagePreview} workspace`} description={`Review procurement records at the ${workflowStagePreview} stage.`} className="procurement-requisitions">
    <section className="rounded-xl border border-line bg-panel p-5 shadow-sm">
      <h2 className="m-0 text-base font-bold text-content">{workflowStagePreview}</h2>
      <p className="mb-4 mt-2 text-sm text-muted">Records and actions for this stage are not available yet.</p>
      <button type="button" onClick={() => selectWorkflowStage('Requisition')} className="rounded-lg bg-accent px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-accent/85">Back to requisitions</button>
    </section>
  </DashboardPageLayout>;

  if (showEvaluation) return <SupplierEvaluationPage onNavigateStage={selectWorkflowStage} onBack={() => {
    setShowEvaluation(false);
  }} />;
  if (showQuotations) return <SupplierQuotationsPage requisitionView onBack={() => {
    setShowQuotations(false);
  }} onNavigateStage={selectWorkflowStage} />;

  if (detailRecord) {
    return <DashboardPageLayout eyebrow="Procurement / Requisitions / Review" title="Requisition details" description="Review the request, its items, and approval progress." className="procurement-requisitions" showHeader={false}>
      {detailLoading && !currentDetailData ? <div role="status" className="rounded-lg border border-line bg-panel p-4 text-sm text-muted">Loading requisition details…</div> : null}
      {detailError && <div role="alert" className="mb-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">{detailError}</div>}
      {publishNotice}
      <ProcurementRequisitionDetail record={detailRecord} solicitation={solicitationByRequisition.get(detailRecord.id)} history={currentApprovalHistory} historyLoading={detailLoading} historyError={detailError} onBack={() => setDetailRecordId(null)} onAssign={() => setMethodRecord(detailRecord)} />
      {methodRecord && <ProcurementMethodAssignment record={methodRecord} rules={rules} existingSolicitation={solicitationByRequisition.get(methodRecord.id)} onClose={() => { setMethodRecord(null); refresh(); }} onComplete={handleSourcingComplete} onOpenWorkspace={onNavigate ? () => { setMethodRecord(null); onNavigate('Sourcing & RFQs'); } : undefined} />}
    </DashboardPageLayout>;
  }

  return <DashboardPageLayout eyebrow="Home / Procurement / Requisitions" title="Requisitions" description="Approved requests ready for procurement sourcing." className="procurement-requisitions" controls={<div className="flex flex-wrap items-center gap-2"><Button variant="outline" iconStart={<LuDownload aria-hidden="true" />} disabled={exporting} onClick={() => void exportRecords()}>{exporting ? 'Preparing export…' : 'Export'}</Button></div>}>
    {error ? <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200">{error}<button type="button" className="ml-3 underline" onClick={refresh}>Retry</button></div> : <div role="note" className="rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-800 dark:border-sky-900 dark:bg-sky-950/30 dark:text-sky-200">{loading ? 'Loading approved requisitions…' : `${records.length} approved requisition${records.length === 1 ? '' : 's'} loaded.`}</div>}
    <div role="note" className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-content dark:border-slate-700 dark:bg-slate-900/40 dark:text-slate-300">Only requests approved through the requisition workflow are shown here. Requests still in approval, returned for revision, rejected, or in draft are excluded.</div>
    {rulesError && <div role="status" className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">Procurement rules unavailable: {rulesError}<button type="button" className="ml-3 underline" onClick={refresh}>Retry</button></div>}
    {publishNotice}
    <DataTable
      label="Approved requisitions"
      minWidthClass="min-w-190"
      loading={loading && !visible.length}
      toolbar={<div className="flex flex-wrap items-center gap-2">
        <div className="min-w-0 min-w-[190px] flex-1"><SearchInput value={search} onValueChange={(value) => {setSearch(value);setPage(1);}} placeholder="Search by reference, description…" aria-label="Search requisitions" /></div>
        <WorkActivityFilter filter={{...activity, setSelection: value => { activity.setSelection(value); setPage(1); }}}/>
        <label className="sr-only" htmlFor="requisition-department-filter">Department</label><Select id="requisition-department-filter" value={departmentFilter} onChange={(event) => {setDepartmentFilter(event.target.value);setPage(1);}} className="min-w-[180px]"><option value="all">All Departments</option>{departments.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</Select>
        <button type="button" aria-expanded={filtersOpen} onClick={() => setFiltersOpen((open) => !open)} className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-line bg-panel px-3 text-xs font-semibold text-muted hover:text-content"><LuFilter size={13}/>Filters</button>
        {filtersOpen && <>
          <label className="grid min-w-[145px] flex-1 gap-1 text-xs font-semibold text-muted"><span>Value Range</span><Select value={valueFilter} onChange={(event) => {setValueFilter(event.target.value);setPage(1);}}><option value="all">All</option>{rules.map((rule) => <option key={rule.id} value={String(rule.id)}>{rule.name} · {rangeLabel(rule)}</option>)}</Select></label>
          <button type="button" className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-line bg-panel px-3 text-xs font-semibold text-muted hover:text-content" onClick={resetFilters}><LuRotateCcw size={13}/>Reset</button>
        </>}
      </div>}
      rows={visible}
      rowKey={(record) => record.id}
      empty={{ title: 'No requests match this view.' }}
      summary={`Showing ${filtered.length ? (activePage - 1) * PAGE_SIZE + 1 : 0}–${Math.min(activePage * PAGE_SIZE, filtered.length)} of ${filtered.length} requisitions`}
      pagination={{ page: activePage, pageCount, onPageChange: setPage }}
      columns={[
        { key: 'activity', header: 'Latest activity', cell: record => <WorkActivitySummary record={record}/> },
        { key: 'request', header: 'Request #', className: 'whitespace-nowrap', cell: (record) => <button type="button" className="font-semibold text-content hover:text-accent" onClick={() => setDetailRecordId(record.id)}>{requestCode(record.id)}</button> },
        { key: 'description', header: 'Item / Description', className: 'max-w-65', cell: (record) => <><span className="block truncate font-medium text-content" title={record.title}>{record.items[0]?.item_name || record.items[0]?.catalogue_item_name || record.items[0]?.custom_name || record.title || 'Purchase requisition'}</span>{record.items.length > 1 && <span className="mt-0.5 block text-xs text-muted">+ {record.items.length - 1} more item{record.items.length === 2 ? '' : 's'}</span>}</> },
        { key: 'amount', header: 'Amount', align: 'end', className: 'whitespace-nowrap font-medium', cell: (record) => { const amount = requisitionAmount(record); return amount == null ? '—' : formatMoney(amount); } },
        { key: 'department', header: 'Department', cell: (record) => [record.department_name, record.section_name].filter(Boolean).join(' / ') || '—' },
        { key: 'status', header: 'Status', cell: (record) => <StatusBadge status={requisitionStatus(record.status)} /> },
        { key: 'sourcing', header: 'Sourcing', className: 'whitespace-nowrap', cell: (record) => { const document = solicitationByRequisition.get(record.id); return document ? `${document.kind.replaceAll('_', ' ')} · ${sourcingStage(document.effective_status || document.status)}` : record.single_source_purchase ? 'Single source' : <span className="text-muted">Not started</span>; } },
        { key: 'date', header: 'Date', className: 'whitespace-nowrap', cell: (record) => formatDate(record.created_at) },
        { key: 'action', header: 'Action', className: 'whitespace-nowrap', cell: (record) => { const rule = rules.find((candidate) => matchesRule(requisitionAmount(record), candidate)); return <><IconButton icon={<LuEye />} aria-label={`View ${requestCode(record.id)}`} title="View details" variant="outline" size="sm" onClick={() => setDetailRecordId(record.id)} />{rule && <span className="sr-only">Suggested rule: {rule.name}</span>}</>; } },
      ]}
    />

    {methodRecord && <ProcurementMethodAssignment record={methodRecord} rules={rules} existingSolicitation={solicitationByRequisition.get(methodRecord.id)} onClose={() => { setMethodRecord(null); refresh(); }} onComplete={handleSourcingComplete} onOpenWorkspace={onNavigate ? () => { setMethodRecord(null); onNavigate('Sourcing & RFQs'); } : undefined} />}
  </DashboardPageLayout>;
}
