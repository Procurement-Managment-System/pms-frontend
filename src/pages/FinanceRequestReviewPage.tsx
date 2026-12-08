import { requestStatusGroup, requestStatusLabel, type RequestStatusGroup } from '../lib/budgetHolder/overview.ts';
import { BudgetHolderApprovalHistory } from '../components/approvals/BudgetHolderApprovalHistory.tsx';
import { ApprovalBlockedNote } from '../components/approvals/ApprovalBlockedReason.tsx';
import { approvalBlockedReason } from '../lib/approvals/approvalBlockedReason.ts';
import { RequestDecisionDialog, type RequestDecision } from '../components/approvals/RequestDecisionDialog.tsx';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LuArrowDownToLine, LuCalendarDays, LuCheck, LuCircleCheck, LuCircleX, LuClock3, LuEye, LuFileText, LuFilter, LuLandmark, LuUserRound, LuWallet, LuX } from 'react-icons/lu';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import '../styles/finance-request-review.css';
import { WorkflowStatusBadge } from '../components/status/WorkflowStatusBadge.tsx';
import { requisitionsApi, type RequisitionRecord } from '../api/requisitions/requisitions.ts';
import { downloadCsv } from '../api/reports/tabularExport.ts';
import { formatDate, formatMoney, kampalaDate, todayInKampala } from '../lib/format/index.ts';
import { DataTable } from '../components/data/index.ts';
import { IconButton, ListTable, SearchInput, SearchableSelect, TableToolbar, type DataTableColumn } from '../design-system/index.ts';
import { AttachmentPreviewList } from '../components/Requests/AttachmentPreview.tsx';
import { useRequisitionAttachmentPreviews } from '../components/Requests/useRequisitionAttachmentPreviews.ts';
import { emitToast } from '../hooks/useToast.ts';
import { requestAmount } from '../utils/approvalQueue.ts';
import { PurchaseRequestDecisionDialog } from '../components/Requests/PurchaseRequestDecisionDialog.tsx';

type ReviewDecision = RequestDecision | 'exception';

type ReviewState = 'In Review' | 'Verified' | 'Returned' | 'Rejected';
type RequestRow = { record: RequisitionRecord; id: string; description: string; department: string; value: number | null; budget: string; state: ReviewState; date: string; requester: string };
const tabs = ['All Requests', 'In Review', 'Verified', 'Returned', 'Rejected'] as const;
const budgetHolderTabs = ['All', 'In Review', 'Approved', 'Returned'] as const;
type ReviewTab = (typeof tabs)[number] | (typeof budgetHolderTabs)[number];
const requestRef = (id: number, submittedAt?: string | null) => `REQ-${(kampalaDate(submittedAt) || todayInKampala()).slice(0, 4)}-${String(id).padStart(4, '0')}`;
const reviewRow = (record: RequisitionRecord): RequestRow => ({
  record,
  id: requestRef(record.id, record.submitted_at),
  description: record.title || record.items.map((item) => item.item_name || item.custom_name || item.catalogue_item_name).filter(Boolean).join(', ') || 'Purchase request',
  department: record.department_name || '—',
  value: requestAmount(record),
  budget: record.department_budget ? (record.department_budget.exceeds_available ? 'Over Budget' : 'Within Budget') : 'Pending check',
  state: record.finance_outcome === 'Returned' || record.status === 'RETURNED_FOR_REVISION' || record.status === 'RETURNED' ? 'Returned' : record.finance_outcome === 'Rejected' || record.status === 'REJECTED' ? 'Rejected' : record.finance_outcome === 'Approved' || record.status === 'APPROVED' || record.status === 'VERIFIED' ? 'Verified' : 'In Review',
  date: formatDate(record.submitted_at),
  requester: record.requester_name || '—',
});

export function RequestReviewPage({
  budgetHolder = false,
  focusRequestId,
  openFirstPending = false,
  title = 'Request Review',
  initialDecision,
  onBackToQueue,
  statusFilter = null,
  onClearStatusFilter,
  onExportActionChange,
}: {
  budgetHolder?: boolean;
  focusRequestId?: number | null;
  openFirstPending?: boolean;
  title?: string;
  initialDecision?: RequestDecision;
  onBackToQueue?: () => void;
  /** Budget Holder only: show one status group, as opened from the overview. */
  statusFilter?: RequestStatusGroup | null;
  onClearStatusFilter?: () => void;
  onExportActionChange?: (action: (() => void) | null) => void;
}) {
  const autoOpened = useRef(false);
  const initialDecisionOpened = useRef(false);
  const reviewRequest = useRef<AbortController | null>(null);
  const [records, setRecords] = useState<RequisitionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [activeTab, setActiveTab] = useState<ReviewTab>(() => budgetHolder ? 'All' : 'All Requests');
  const [search, setSearch] = useState('');
  const [department, setDepartment] = useState('All departments');
  const [budgetStatus, setBudgetStatus] = useState('All statuses');
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [selected, setSelected] = useState<RequestRow | null>(null);
  const [detail, setDetail] = useState<RequisitionRecord | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [reasonDialog, setReasonDialog] = useState<ReviewDecision | null>(null);
  const [previewDocument, setPreviewDocument] = useState<NonNullable<RequisitionRecord['attachments']>[number] | null>(null);
  const { previews, downloadAttachment } = useRequisitionAttachmentPreviews(budgetHolder ? detail?.attachments : undefined);
  const rows = useMemo(() => records.map(reviewRow), [records]);

  useEffect(() => {
    const controller = new AbortController();
    let poll: number | undefined;
      const timer = window.setTimeout(() => {
      setLoading(true); setError('');
      const requests = budgetHolder
        ? requisitionsApi.listReview('', 100, controller.signal)
        : requisitionsApi.listFinanceHistory(controller.signal);
      void requests.then((result) => {
        if (!controller.signal.aborted) setRecords(result);
      }).catch((reason: unknown) => {
        if (!controller.signal.aborted) { setRecords([]); setError(reason instanceof Error ? reason.message : budgetHolder ? 'Review requests could not be loaded.' : 'Finance review requests could not be loaded.'); }
      }).finally(() => { if (!controller.signal.aborted) { setLoading(false); poll = window.setTimeout(() => setReloadKey((value) => value + 1), 30_000); } });
    }, 0);
    return () => { window.clearTimeout(timer); window.clearTimeout(poll); controller.abort(); };
  }, [budgetHolder, reloadKey]);

  const filtered = useMemo(() => rows.filter((request) => {
    const matchesTab = activeTab === 'All Requests' || activeTab === 'All'
      || (activeTab === 'Approved' ? request.state === 'Verified' : request.state === activeTab);
    const matchesSearch = `${request.id} ${request.description} ${request.department} ${request.requester}`.toLowerCase().includes(search.toLowerCase());
    const matchesDepartment = department === 'All departments' || request.department === department;
    const matchesBudget = budgetStatus === 'All statuses' || request.budget === budgetStatus;
    const submittedDate = request.record.submitted_at?.slice(0, 10) ?? '';
    const matchesFromDate = !fromDate || (submittedDate !== '' && submittedDate >= fromDate);
    const matchesToDate = !toDate || (submittedDate !== '' && submittedDate <= toDate);
    const matchesStatus = !statusFilter || requestStatusGroup(request.record) === statusFilter;
    return matchesTab && matchesSearch && matchesDepartment && matchesBudget && matchesFromDate && matchesToDate && matchesStatus;
  }), [activeTab, budgetStatus, department, fromDate, rows, search, statusFilter, toDate]);
  const counts: Record<(typeof tabs)[number], number> = {
    'All Requests': rows.length,
    'In Review': rows.filter((row) => row.state === 'In Review').length,
    Verified: rows.filter((row) => row.state === 'Verified').length,
    Returned: rows.filter((row) => row.state === 'Returned').length,
    Rejected: rows.filter((row) => row.state === 'Rejected').length,
  };
  const visibleStatusTabs: { value: ReviewTab; label: string; count: number }[] = budgetHolder
    ? [
        { value: 'All', label: 'All', count: rows.length },
        { value: 'In Review', label: 'In Review', count: counts['In Review'] },
        { value: 'Approved', label: 'Approved', count: counts.Verified },
        { value: 'Returned', label: 'Returned', count: counts.Returned },
      ]
    : tabs.map((tab) => ({ value: tab, label: tab === 'Verified' ? 'Approved' : tab, count: counts[tab] }));

  const openRequest = useCallback(async (row: RequestRow) => {
    reviewRequest.current?.abort();
    const controller = new AbortController();
    if (budgetHolder) reviewRequest.current = controller;
    setSelected(row);
    setDetailLoading(true);
    setDetail(null);
    setError('');
    setDetailError('');
    try {
      const result = budgetHolder
        ? await requisitionsApi.getReview(row.record.id, controller.signal)
        : await requisitionsApi.getFinanceReview(row.record.id);
      if (!controller.signal.aborted) setDetail(result);
    } catch (cause) {
      if (controller.signal.aborted) return;
      const message = cause instanceof Error ? cause.message : 'Request details could not be loaded.';
      if (budgetHolder) setDetailError(message);
      else setError(message);
    } finally {
      if (!controller.signal.aborted) setDetailLoading(false);
    }
  }, [budgetHolder]);

  useEffect(() => { autoOpened.current = false; }, [focusRequestId, openFirstPending]);
  useEffect(() => {
    if (!budgetHolder || autoOpened.current || loading) return;
    const timer = window.setTimeout(() => {
      const row = focusRequestId != null
        ? rows.find((item) => item.record.id === focusRequestId)
        : openFirstPending ? rows.find((item) => item.record.status === 'SUBMITTED' && item.record.can_review) : null;
      if (row) {
        autoOpened.current = true;
        void openRequest(row);
      } else if (focusRequestId != null) {
        autoOpened.current = true;
        const controller = new AbortController();
        reviewRequest.current?.abort();
        reviewRequest.current = controller;
        void requisitionsApi.getReview(focusRequestId, controller.signal).then((record) => {
          if (controller.signal.aborted) return;
          setSelected(reviewRow(record));
          setDetail(record);
          setDetailLoading(false);
          setDetailError('');
        }).catch((cause: unknown) => {
          if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Request details could not be loaded.');
        });
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [budgetHolder, focusRequestId, loading, openFirstPending, openRequest, rows]);

  useEffect(() => () => reviewRequest.current?.abort(), []);

  const canApprove = detail?.available_actions
    ? detail.available_actions.includes('approve')
    : detail?.can_approve === true;
  const canReturn = detail?.available_actions
    ? detail.available_actions.includes('return')
    : detail?.can_return === true;
  const canReject = detail?.available_actions
    ? detail.available_actions.includes('reject')
    : detail?.can_reject === true;
  const requestApproved = detail?.status === 'APPROVED';
  const holderApproved = budgetHolder && detail?.status === 'SUBMITTED' && detail.approval_stages?.some((stage) =>
    stage.role.trim().toLowerCase().replace(/[_-]/g, ' ') === 'budget holder' && stage.state === 'completed',
  );
  const isApproved = requestApproved || Boolean(holderApproved) || (!budgetHolder && detail?.finance_outcome === 'Approved');
  const detailStatus = !budgetHolder && detail?.finance_outcome && detail.finance_outcome !== 'In Review'
    ? detail.finance_outcome : requestApproved ? 'Approved' : 'For Review';
  const approveUnavailable = isApproved || (budgetHolder ? !canApprove : !detail?.can_validate_budget && !detail?.can_approve);
  const blockedReason = isApproved ? null : approvalBlockedReason(detail, approveUnavailable);
  const canRefer = !isApproved && detail?.status === 'SUBMITTED' && detail.can_review === true
    && !canApprove && detail.department_budget?.requires_exception === true && !detail.budget_exception_requested_at;

  useEffect(() => {
    if (!budgetHolder || !detail || !initialDecision || initialDecisionOpened.current) return;
    if (!(initialDecision === 'approve' ? canApprove : initialDecision === 'return' ? canReturn : canReject)) return;
    const timer = window.setTimeout(() => {
      initialDecisionOpened.current = true;
      setReasonDialog(initialDecision);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [budgetHolder, canApprove, canReject, canReturn, detail, initialDecision]);

  function closeDetail() {
    reviewRequest.current?.abort();
    setSelected(null);
    setDetail(null);
    setPreviewDocument(null);
    onBackToQueue?.();
  }

  async function decide(action: ReviewDecision, reason: string) {
    if (!detail) throw new Error('Select a purchase request first.');
    setBusy(true); setError(''); setNotice('');
    let message: string;
    try {
      if (action === 'approve') {
        if (!budgetHolder) {
          const validation = await requisitionsApi.validateFinanceBudget(detail.id);
          if (!validation.is_sufficient) {
            setDetail(await requisitionsApi.getFinanceReview(detail.id));
            throw new Error(validation.message || 'Available budget is insufficient for this request.');
          }
        }
        await requisitionsApi.approve(detail.id, false, reason);
        message = budgetHolder ? 'Request approved.' : 'Request verified and approved.';
      } else if (action === 'reject') {
        await (budgetHolder ? requisitionsApi.reject : requisitionsApi.financeReject)(detail.id, reason);
        message = 'Request rejected.';
      } else if (action === 'exception') {
        await requisitionsApi.requestBudgetException(detail.id, reason);
        message = 'Sent for exception review.';
      } else {
        await (budgetHolder ? requisitionsApi.returnForRevision : requisitionsApi.financeReturn)(detail.id, reason);
        message = 'Request sent back for changes.';
      }
      if (budgetHolder) emitToast(message);
      else setNotice(message);
      onBackToQueue?.();
      setSelected(null); setDetail(null); setPreviewDocument(null); setReloadKey((value) => value + 1);
    } finally { setBusy(false); }
  }

  const financeCount = records.length;
  const budget = detail?.department_budget;
  const documents = detail?.attachments ?? [];
  const financeRequestColumns: DataTableColumn<RequestRow>[] = [
    { key: 'request-no', header: 'Request No.', className: 'font-semibold text-accent', cell: (row) => row.id },
    { key: 'description', header: 'Description', className: 'max-w-56', cell: (row) => row.description },
    { key: 'department', header: 'Department', cell: (row) => row.department },
    { key: 'value', header: 'Value (UGX)', align: 'end', cell: (row) => formatMoney(row.value) },
    { key: 'budget', header: 'Budget Status', cell: (row) => <WorkflowStatusBadge status={row.budget}/> },
    { key: 'status', header: 'Status', cell: (row) => <WorkflowStatusBadge status={budgetHolder ? row.record.status_display : row.state === 'Verified' ? 'Approved' : row.state}/> },
    { key: 'received', header: 'Received', className: 'whitespace-nowrap text-muted', cell: (row) => row.date },
  ];
  const budgetHolderRequestColumns: DataTableColumn<RequestRow>[] = [
    { key: 'request-no', header: 'Request No.', className: 'whitespace-nowrap font-semibold text-accent', cell: (row) => row.id },
    { key: 'description', header: 'Description', className: 'max-w-56', cell: (row) => row.description },
    { key: 'department', header: 'Department', cell: (row) => row.department },
    { key: 'requester', header: 'Requested by', cell: (row) => row.requester },
    { key: 'value', header: 'Value (UGX)', align: 'end', className: 'whitespace-nowrap', cell: (row) => formatMoney(row.value) },
    { key: 'budget', header: 'Budget status', cell: (row) => <WorkflowStatusBadge status={row.budget}/> },
    { key: 'stage', header: 'Stage', cell: (row) => row.record.current_level_name || row.record.status_display || '—' },
    { key: 'needed-by', header: 'Needed by', className: 'whitespace-nowrap', cell: (row) => formatDate(row.record.required_date) },
    { key: 'action', header: 'Action', align: 'end', className: 'whitespace-nowrap', cell: (row) => (
      <IconButton variant="outline" size="sm" icon={<LuEye aria-hidden="true" />} onClick={(event) => { event.stopPropagation(); void openRequest(row); }} aria-label={`View request ${row.id}`} title="View request" />
    ) },
  ];
  const exportReport = useCallback(() => {
    if (budgetHolder) {
      downloadCsv(
        'budget-holder-request-approvals',
        ['Request No.', 'Description', 'Department', 'Requested by', 'Value (UGX)', 'Budget status', 'Stage', 'Needed by'],
        filtered.map((row) => [row.id, row.description, row.department, row.requester, row.value, row.budget, row.record.current_level_name || row.record.status_display, row.record.required_date]),
      );
      return;
    }
    downloadCsv(
      'finance-request-review',
      ['Request No.', 'Description', 'Department', 'Requester', 'Value (UGX)', 'Budget Status', 'Finance Status', 'Received'],
      filtered.map((row) => [row.id, row.description, row.department, row.requester, row.value, row.budget, row.state, row.date]),
    );
  }, [budgetHolder, filtered]);
  useEffect(() => {
    if (!budgetHolder || !onExportActionChange) return;
    onExportActionChange(exportReport);
    return () => onExportActionChange(null);
  }, [budgetHolder, exportReport, onExportActionChange]);
  return <DashboardPageLayout eyebrow={budgetHolder ? 'Budget Holder' : 'Finance'} title={title}
    description={budgetHolder ? 'Review purchase requests, budget impact and supporting documents.' : 'Review approved requisitions, verify financial details, budget impact and supporting documents before payment.'} className="finance-request-review-page" showHeader={!budgetHolder} controls={!budgetHolder ? <button type="button" className="frr-export" onClick={exportReport}><LuArrowDownToLine size={14}/> Export</button> : undefined}>
    {error && <div className="frr-message frr-message-error" role="alert">{error}</div>}
    {notice && <div className="frr-message" role="status">{notice}</div>}
    {!budgetHolder && <div className="frr-summary" aria-label="Request summary">
      <article className="frr-summary-card frr-summary-purple"><span className="frr-summary-icon"><LuFileText/></span><div><strong>{loading ? '—' : financeCount}</strong><b>{budgetHolder ? 'Requests for Review' : 'Requests for Finance'}</b><small>{budgetHolder ? 'Requests on your budget lines' : 'Dept. approved & awaiting finance'}</small></div></article>
      <article className="frr-summary-card frr-summary-amber"><span className="frr-summary-icon"><LuClock3/></span><div><strong>{loading ? '—' : counts['In Review']}</strong><b>In Review</b><small>{budgetHolder ? 'Waiting for review' : 'Currently under verification'}</small></div></article>
      <article className="frr-summary-card frr-summary-green"><span className="frr-summary-icon"><LuCircleCheck/></span><div><strong>{counts.Verified}</strong><b>Approved</b><small>{budgetHolder ? 'Budget decision recorded' : 'Finance approval recorded'}</small></div></article>
      <article className="frr-summary-card frr-summary-red"><span className="frr-summary-icon"><LuCircleX/></span><div><strong>{counts.Returned}</strong><b>Returned</b><small>Returned for clarification</small></div></article>
    </div>}
    <div className={budgetHolder ? 'cfo-approval-tabs frr-approval-status-tabs' : 'frr-tabs'} role="tablist" aria-label="Request status">
      {visibleStatusTabs.map((tab) => <button key={tab.value} type="button" role="tab" aria-selected={activeTab === tab.value} className={budgetHolder ? 'cfo-approval-tab' : activeTab === tab.value ? 'is-active' : ''} onClick={() => setActiveTab(tab.value)}>{tab.label} ({loading ? '—' : tab.count})</button>)}
    </div>
    {budgetHolder ? (
      <ListTable
        label="Budget Holder requests"
        title="Request approvals"
        countLabel={loading ? '— requests' : `${filtered.length} ${filtered.length === 1 ? 'request' : 'requests'}`}
        loadingCountLabel="— requests"
        rows={filtered}
        rowKey={(row) => row.id}
        columns={budgetHolderRequestColumns}
        loading={loading && !records.length}
        error={error || null}
        onRetry={() => setReloadKey((value) => value + 1)}
        activeRow={{ activeKey: selected?.id, onActivate: (row) => void openRequest(row) }}
        empty={{ title: 'No requests match this view.' }}
        pageSize={10}
        pageResetKey={JSON.stringify([activeTab, budgetStatus, department, fromDate, search, toDate])}
        minWidthClass="min-w-200"
        toolbar={
          <>
            <TableToolbar
              className="cfo-table-toolbar"
              search={<SearchInput value={search} onValueChange={setSearch} placeholder="Search requests…" aria-label="Search requests" />}
              filters={
                <div className="frr-table-controls">
                  <SearchableSelect className="frr-filter-select" value={department} onChange={(event) => setDepartment(event.target.value)} aria-label="Filter department"><option>All departments</option>{[...new Set(rows.map((item) => item.department).filter((item) => item !== '—'))].map((item) => <option key={item}>{item}</option>)}</SearchableSelect>
                  <SearchableSelect className="frr-filter-select" value={budgetStatus} onChange={(event) => setBudgetStatus(event.target.value)} aria-label="Filter budget status"><option>All statuses</option><option>Within Budget</option><option>Over Budget</option><option>Pending check</option></SearchableSelect>
                  <button className="frr-filter-button" type="button" aria-label="More filters" aria-expanded={showAdvancedFilters} aria-controls="frr-advanced-filters" onClick={() => setShowAdvancedFilters((visible) => !visible)}><LuFilter size={14}/></button>
                </div>
              }
            />
            {showAdvancedFilters && <div className="frr-advanced-filters" id="frr-advanced-filters">
              <label>Submitted from<input type="date" value={fromDate} max={toDate || undefined} onChange={(event) => setFromDate(event.target.value)} /></label>
              <label>Submitted to<input type="date" value={toDate} min={fromDate || undefined} onChange={(event) => setToDate(event.target.value)} /></label>
              {(fromDate || toDate) && <button type="button" onClick={() => { setFromDate(''); setToDate(''); }}>Clear dates</button>}
            </div>}
          </>
        }
      />
    ) : (
      <div className="frr-review-layout">
        <div className="frr-list-panel">
          <div className="frr-filters">
            <div className="min-w-0"><SearchInput value={search} onValueChange={setSearch} placeholder="Search requests…" aria-label="Search requests" /></div>
            <SearchableSelect value={department} onChange={(event) => setDepartment(event.target.value)} aria-label="Filter department"><option>All departments</option>{[...new Set(rows.map((item) => item.department).filter((item) => item !== '—'))].map((item) => <option key={item}>{item}</option>)}</SearchableSelect>
            <SearchableSelect value={budgetStatus} onChange={(event) => setBudgetStatus(event.target.value)} aria-label="Filter budget status"><option>All statuses</option><option>Within Budget</option><option>Over Budget</option><option>Pending check</option></SearchableSelect>
            <button className="frr-filter-button" type="button" aria-label="More filters" aria-expanded={showAdvancedFilters} aria-controls="frr-advanced-filters" onClick={() => setShowAdvancedFilters((visible) => !visible)}><LuFilter size={14}/></button>
          </div>
        {statusFilter && <p className="flex flex-wrap items-center gap-2 text-xs text-muted" role="status">Filtered to: {requestStatusLabel(statusFilter)}.{onClearStatusFilter && <button type="button" className="font-semibold text-accent underline" onClick={onClearStatusFilter}>Show all requests</button>}</p>}
        {showAdvancedFilters && <div className="frr-advanced-filters" id="frr-advanced-filters">
          <label>Submitted from<input type="date" value={fromDate} max={toDate || undefined} onChange={(event) => setFromDate(event.target.value)} /></label>
          <label>Submitted to<input type="date" value={toDate} min={fromDate || undefined} onChange={(event) => setToDate(event.target.value)} /></label>
          {(fromDate || toDate) && <button type="button" onClick={() => { setFromDate(''); setToDate(''); }}>Clear dates</button>}
        </div>}
        <DataTable
          label="Finance requests"
          minWidthClass="min-w-200"
          loading={loading && !filtered.length}
          rows={filtered}
          rowKey={(row) => row.id}
          activeRow={{ activeKey: selected?.id, onActivate: (row) => void openRequest(row) }}
          empty={{ title: 'No Finance requests match this view.' }}
          summary={`Showing ${filtered.length ? 1 : 0}–${filtered.length} of ${filtered.length} requests`}
          columns={financeRequestColumns}
        />
      </div>
      </div>
    )}
    {selected && <div className="frr-modal-backdrop" onMouseDown={closeDetail}><aside className="frr-detail frr-detail-modal" role="dialog" aria-modal="true" aria-labelledby="frr-detail-title" onMouseDown={(event) => event.stopPropagation()}>
        <header><div><h2 id="frr-detail-title">Request Details</h2><WorkflowStatusBadge status={detailStatus === 'For Review' ? 'In Review' : detailStatus}>{detailLoading ? 'Loading…' : detailStatus}</WorkflowStatusBadge></div><button type="button" aria-label="Close request details" onClick={budgetHolder ? closeDetail : () => { setSelected(null); setDetail(null); }}><LuX size={15}/></button></header>
        <strong className="frr-selected-id">{selected.id}</strong><p className="frr-selected-description">{detail?.title ?? selected.description}</p>
        {detailLoading ? <p className="frr-detail-loading">Loading request information…</p> : detailError ? <p className="frr-detail-loading" role="alert">{detailError} <button type="button" className="text-button" onClick={() => void openRequest(selected)}>Retry</button></p> : detail && <>
          <dl className="frr-request-facts"><div><dt><LuLandmark/>Department</dt><dd>{detail.department_name || '—'}</dd></div>{detail.section_name && <div><dt>Section</dt><dd>{detail.section_name}</dd></div>}<div><dt><LuUserRound/>Requested by</dt><dd>{detail.requester_name || '—'}</dd></div><div><dt><LuCalendarDays/>Date Submitted</dt><dd>{formatDate(detail.submitted_at)}</dd></div>{budgetHolder
            ? <div><dt><LuCheck/>Budget line</dt><dd>{detail.budget_line_name || detail.cost_centre || 'Unavailable'}</dd></div>
            : <div><dt><LuCheck/>Finance budget check</dt><dd>{detail.finance_budget_validation ? (detail.finance_budget_validation.is_sufficient ? 'Passed' : 'Insufficient funds') : 'Not checked'}</dd></div>}<div><dt><LuWallet/>Request Value</dt><dd>{formatMoney(detail.estimated_total ?? selected.value)}</dd></div></dl>
          <section className="frr-detail-section"><header><h3>Justification</h3></header><p className="whitespace-pre-wrap">{detail.justification || 'No justification was provided.'}</p></section>
          <section className="frr-detail-section"><header><h3>Budget Impact</h3></header><div className="frr-budget-stats"><div><small>Allocated</small><strong>{formatMoney(budget?.allocated)}</strong></div><div><small>Committed</small><strong>{formatMoney(budget?.committed)}</strong></div>{budgetHolder && <>
            <div><small>Department available balance</small><strong>{formatMoney(budget?.available)}</strong></div>
            <div><small>Utilisation</small><strong>{budget?.has_budget && Number(budget.allocated) > 0 ? `${Math.round(Number(budget.spent) / Number(budget.allocated) * 100)}%` : 'Unavailable'}</strong></div>
          </>}<div><small>Available after request</small><strong className="available">{formatMoney(budget?.available_after_request, { missing: 'Unavailable' })}</strong></div></div>{budget?.item_budget_issue && budget.item_budget_issue !== blockedReason && <p>{budget.item_budget_issue}</p>}{detail.finance_budget_validation && <p>{detail.finance_budget_validation.message}</p>}</section>
          <section className="frr-detail-section"><header><h3>Supporting Documents ({documents.length})</h3></header>{budgetHolder && previews.length > 0 ? <AttachmentPreviewList files={previews} onDownload={downloadAttachment} /> : <ul className="frr-documents">{documents.map((document) => <li key={document.id}><button className="frr-document-open" type="button" onClick={() => setPreviewDocument(document)}><LuFileText size={15}/><span><strong>{document.original_name}</strong><small>{formatDate(document.uploaded_at)} · {document.original_name.split('.').pop()?.toUpperCase() || 'FILE'}</small></span></button><a className="frr-document-download" href={document.file} download={document.original_name} aria-label={`Download ${document.original_name}`}><LuArrowDownToLine size={13}/></a></li>)}{!documents.length && <li>No supporting documents attached.</li>}</ul>}
            {previewDocument && <div className="frr-document-preview"><header><strong>{previewDocument.original_name}</strong><button type="button" aria-label="Close document preview" onClick={() => setPreviewDocument(null)}><LuX size={14}/></button></header>{/\.(pdf)$/i.test(previewDocument.original_name) ? <iframe title={`Preview ${previewDocument.original_name}`} src={previewDocument.file}/> : /\.(png|jpe?g|gif|webp)$/i.test(previewDocument.original_name) ? <img src={previewDocument.file} alt={previewDocument.original_name}/> : <div className="frr-document-preview-fallback">This file can be downloaded to view its contents. <a href={previewDocument.file} download={previewDocument.original_name}>Download file</a></div>}</div>}
          </section>
          {budgetHolder && <BudgetHolderApprovalHistory key={detail.id} requestId={detail.id} />}
          <div className="frr-actions"><button type="button" className="return" disabled={busy || isApproved || !(budgetHolder ? canReturn : detail.can_return)} onClick={() => setReasonDialog('return')}>Send back for changes</button>{!canRefer && <button type="button" className="verify" disabled={busy || approveUnavailable} title={blockedReason ?? undefined} aria-describedby={blockedReason ? 'frr-approval-blocked-reason' : undefined} onClick={() => setReasonDialog('approve')}><LuCheck size={13}/> {isApproved ? 'Approved' : busy ? 'Saving…' : budgetHolder ? 'Approve' : 'Verify & Approve'}</button>}<button type="button" className="clarify" disabled={busy || isApproved || !(budgetHolder ? canReject : detail.can_reject)} onClick={() => setReasonDialog('reject')}>Reject</button>
            {budgetHolder && canRefer && <button type="button" className="clarify" disabled={busy} onClick={() => setReasonDialog('exception')}>Request exception</button>}
          </div>
          {blockedReason ? <ApprovalBlockedNote id="frr-approval-blocked-reason" reason={blockedReason} className="frr-message" /> : budgetHolder && !isApproved && !canApprove && detail.status === 'SUBMITTED' && (
            <p className="frr-message" role="status">{detail.budget_exception_requested_at ? 'An exception review has already been requested.' : 'Approval is unavailable for this request.'}</p>
          )}
        </>}
      </aside></div>}
    {reasonDialog === 'exception' && <RequestDecisionDialog decision={reasonDialog}
      reasonOptions={{ label: 'Reason for exception', minLength: 1, maxLength: 1000, description: 'Explain why this request needs an exception review.' }}
      onClose={() => setReasonDialog(null)} onConfirm={(reason) => decide(reasonDialog, reason)} />}
    {reasonDialog && reasonDialog !== 'exception' && detail && <PurchaseRequestDecisionDialog decision={reasonDialog} record={detail}
      onClose={() => setReasonDialog(null)} onConfirm={(reason) => decide(reasonDialog, reason)} />}
  </DashboardPageLayout>;
}

export function FinanceRequestReviewPage() {
  return <RequestReviewPage />;
}
