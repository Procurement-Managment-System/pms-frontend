import { useCurrentTime } from '../hooks/useCurrentTime.ts';
import { PurchaseRequestDecisionDialog } from '../components/Requests/PurchaseRequestDecisionDialog.tsx';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import {
  LuArrowUpDown,
  LuCheck,
  LuChevronLeft,
  LuChevronRight,
  LuFileText,
  LuFilter,
  LuHistory,
  LuRotateCcw,
  LuSearch,
  LuX,
} from 'react-icons/lu';
import { ReviewerFrame } from '../components/layout/ReviewerFrame.tsx';
import { requisitionsApi, type RequisitionApprovalHistory, type RequisitionRecord } from '../api/requisitions/requisitions.ts';
import { WorkActivitySummary, WorkActivityFilter, useWorkActivityFilter } from '../components/shared/WorkActivity.tsx';
import { CatalogueRequisitionsTable } from '../components/approvals/CatalogueRequisitionsTable.tsx';
import { CatalogueDecisionHistory } from '../components/approvals/CatalogueDecisionHistory.tsx';
import { CatalogueDecisionQueue } from '../components/approvals/CatalogueDecisionQueue.tsx';
import { ApprovalRowActions } from '../components/approvals/ApprovalRowActions.tsx';
import {
  reviewerApprovalLabels, reviewerApprovalSource, emptyApprovalFilters, itemTitle, requestAmount, requestCode, requestDate, statusOf, submittedLabel, urgency,
  type ApprovalFilters,
  type ApprovalQueueLabels, type ApprovalQueueSource, type ApprovalTab,
} from '../utils/approvalQueue.ts';
import { emitToast } from '../hooks/useToast.ts';
import { acquireApprovalDecisionLock, getReviewableApprovals } from '../utils/reviewerApprovals.ts';
import '../styles/reviewer/createPurchaseRequest.css';
import '../styles/reviewer/departmentApprovals.css';
import { formatDateTime, formatMoney } from '../lib/format/index.ts';
import { ApprovalConfirmation } from '../components/Requests/ApprovalConfirmation.tsx';
import { SearchInput, SearchableSelect } from '../design-system/ui/index.ts';
import { useAccess } from '../access/useAccess.ts';
import { buildDecisionHistoryRows, filterDecisionHistoryRows } from '../utils/approvalHistory.ts';

type Tab = ApprovalTab;
interface ReviewerApprovalsPageProps {
  dark?: boolean;
  toggleTheme?: () => void;
  onReviewRequest: (requestId: number) => void;
  /** Where the queue loads from and decisions go. Defaults to the Reviewer review endpoints. */
  source?: ApprovalQueueSource;
  labels?: ApprovalQueueLabels;
  /** Draws the page around the screen. Defaults to the Reviewer workspace frame. */
  renderFrame?: (content: ReactNode, pendingCount: number) => ReactNode;
  /** When set, the return icon is shown but unavailable, with this tooltip. */
  returnUnavailableHint?: string;
  /** Use the Reviewer's decision table in history; other roles retain the request lookup. */
  showDecisionHistoryTable?: boolean;
  /** Hide the approval history control and dialog for roles that do not use them. */
  showApprovalHistory?: boolean;
  /** Hide the breadcrumb when the surrounding workspace already establishes the role. */
  showBreadcrumb?: boolean;
  /**
   * Show all catalogue requisitions in one table above the role's own queue, which then
   * appears only while it has requests (the Reviewer workspace).
   */
  catalogueTable?: boolean;
}

export function ReviewerApprovalsPage({
  dark = false, toggleTheme = () => {}, onReviewRequest, source = reviewerApprovalSource,
  labels = reviewerApprovalLabels, renderFrame, returnUnavailableHint, showDecisionHistoryTable = true,
  showApprovalHistory = true, showBreadcrumb = true, catalogueTable = false,
}: ReviewerApprovalsPageProps) {
  const { profile } = useAccess();
  const reviewerMode = labels.breadcrumb.startsWith('Reviewer');
  const showReviewerSafeHistory = showDecisionHistoryTable && profile.label !== 'Reviewer';
  const now = useCurrentTime();
  const [records, setRecords] = useState<RequisitionRecord[]>([]);
  const [queueError, setQueueError] = useState('');
  const [historyRecords, setHistoryRecords] = useState<RequisitionRecord[]>([]);
  const [loadedKey, setLoadedKey] = useState<{ source: ApprovalQueueSource; search: string } | null>(null);
  const [tab, setTab] = useState<ApprovalTab>('pending');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<'oldest' | 'newest' | 'highest' | 'lowest' | 'priority'>('oldest');
  const [filterNow] = useState(() => Date.now());
  const [filters, setFilters] = useState<ApprovalFilters>(emptyApprovalFilters);
  const [draftFilters, setDraftFilters] = useState<ApprovalFilters>(emptyApprovalFilters);
  const [filterOpen, setFilterOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyRequestId, setHistoryRequestId] = useState('');
  const [approvalHistory, setApprovalHistory] = useState<RequisitionApprovalHistory | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState('');
  const [historySearch, setHistorySearch] = useState('');
  const [historyCostCentre, setHistoryCostCentre] = useState('');
  const [historyDateRange, setHistoryDateRange] = useState('all');
  const [historyStatus, setHistoryStatus] = useState('all');
  const [historyPage, setHistoryPage] = useState(1);
  const [approvalTarget, setApprovalTarget] = useState<RequisitionRecord | null>(null);
  const [returnTarget, setReturnTarget] = useState<RequisitionRecord | null>(null);
  const [rejectTarget, setRejectTarget] = useState<RequisitionRecord | null>(null);
  const [decisionBusy, setDecisionBusy] = useState(false);
  const [decisionError, setDecisionError] = useState('');
  const decisionInFlight = useRef(false);
  const [sessionDecidedIds, setSessionDecidedIds] = useState<number[]>([]);

  const serverSearch = source.searchOnServer ? search : '';
  const loading = !loadedKey || loadedKey.source !== source || loadedKey.search !== serverSearch;
  useEffect(() => {
    const controller = new AbortController();
    void source.list(serverSearch, controller.signal)
      .then((items) => { if (!controller.signal.aborted) { setRecords(items); setQueueError(''); setLoadedKey({ source, search: serverSearch }); } })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) {
          setRecords([]);
          setQueueError(reason instanceof Error ? reason.message : 'Approvals could not be loaded.');
          setLoadedKey({ source, search: serverSearch });
        }
      });
    return () => controller.abort();
  }, [source, serverSearch]);

  useEffect(() => {
    if (!source.history) return;
    const controller = new AbortController();
    void source.history(controller.signal)
      .then((items) => { if (!controller.signal.aborted) setHistoryRecords(items); })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) {
          setHistoryRecords([]);
          emitToast(reason instanceof Error ? reason.message : 'Completed approvals could not be loaded.', 'error');
        }
      });
    return () => controller.abort();
  }, [source]);

  const allRecords = useMemo(() => {
    const byId = new Map((source.history ? historyRecords : []).map((record) => [record.id, record]));

    for (const record of records) byId.set(record.id, record);
    return [...byId.values()];
  }, [historyRecords, records, source.history]);
  // The older department queue is shown only while it still has requests.
  // With the catalogue table, the older queue appears only once it has requests (no loading flash).
  const showOlderQueue = !catalogueTable || allRecords.length > 0;

  const pending = useMemo(
    () => getReviewableApprovals(records).filter((record) => !sessionDecidedIds.includes(record.id)),
    [records, sessionDecidedIds],
  );
  const approved = useMemo(
    () => allRecords.filter((record) => record.status === 'APPROVED'),
    [allRecords],
  );
  const rejected = useMemo(() => allRecords.filter((record) => record.status === 'REJECTED'), [allRecords]);
  const returned = useMemo(() => allRecords.filter((record) => record.status === 'RETURNED_FOR_REVISION' || record.status === 'RETURNED'), [allRecords]);
  const displayedBase = tab === 'all' ? allRecords : tab === 'pending' ? pending : tab === 'approved' ? approved : tab === 'rejected' ? rejected : returned;
  const activity = useWorkActivityFilter(allRecords);
  const departments = useMemo(() => [...new Set(pending.map((record) => record.department_name).filter((name): name is string => Boolean(name)))].sort(), [pending]);
  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    const matches = displayedBase.filter((record) => {
      if (!activity.matches(record)) return false;
      const searchable = [requestCode(record.id), record.title, itemTitle(record), record.requester_name, record.department_name, record.category, record.request_type_display].join(' ').toLowerCase();
      return (!query || searchable.includes(query))
        && (!filters.department || record.department_name === filters.department)
        && (!filters.priority || urgency(record) === filters.priority)
        && (!filters.status || record.status === filters.status)
        && (!filters.supplier || searchable.includes(filters.supplier.toLowerCase()))
        && (!filters.requestType || record.request_type_display === filters.requestType)
        && (!filters.submitted || (filterNow - new Date(requestDate(record)).getTime()) <= Number(filters.submitted) * 86_400_000);
    });
    return matches.sort((a, b) => {
      if (sort === 'highest' || sort === 'lowest') {
        const left = requestAmount(a);
        const right = requestAmount(b);
        if (left === null || right === null) return left === right ? 0 : left === null ? 1 : -1;
        return sort === 'highest' ? right - left : left - right;
      }
      if (sort === 'priority') return Number(b.is_emergency) - Number(a.is_emergency) || new Date(requestDate(a)).getTime() - new Date(requestDate(b)).getTime();
      const dateOrder = new Date(requestDate(a)).getTime() - new Date(requestDate(b)).getTime();
      return sort === 'newest' ? -dateOrder : dateOrder;
    });
  }, [activity.matches, displayedBase, filterNow, filters, search, sort]);
  const allCount = allRecords.length;
  const completedQueueUnavailable = ['approved', 'rejected', 'returned'].includes(tab) && displayedBase.length === 0;

  const decisionHistoryRows = useMemo(() => buildDecisionHistoryRows(records), [records]);
  const historyCostCentres = useMemo(() => [...new Set(decisionHistoryRows.map(({ record }) => record.cost_centre || record.budget_line_name || '').filter(Boolean))].sort(), [decisionHistoryRows]);
  const filteredHistoryRows = useMemo(() => filterDecisionHistoryRows(
    decisionHistoryRows, historySearch, historyCostCentre, historyDateRange, historyStatus, now,
  ), [decisionHistoryRows, historySearch, historyCostCentre, historyStatus, historyDateRange, now]);
  const historyPageSize = 20;
  const historyPageCount = Math.max(1, Math.ceil(filteredHistoryRows.length / historyPageSize));
  const pagedHistoryRows = filteredHistoryRows.slice((historyPage - 1) * historyPageSize, historyPage * historyPageSize);

  const review = (record: RequisitionRecord) => {
    onReviewRequest(record.id);
  };

  async function loadApprovalHistory() {
    const id = Number(historyRequestId.trim());
    if (!Number.isSafeInteger(id) || id < 1) {
      setHistoryError('Enter a valid request ID.');
      setApprovalHistory(null);
      return;
    }
    setHistoryLoading(true);
    setHistoryError('');
    setApprovalHistory(null);
    try {
      setApprovalHistory(await requisitionsApi.approvalHistory(id));
    } catch (reason: unknown) {
      setHistoryError(reason instanceof Error && reason.message ? reason.message : 'Approval history could not be loaded.');
    } finally {
      setHistoryLoading(false);
    }
  }

  async function submitApproval(comment = '') {
    if (!approvalTarget || !acquireApprovalDecisionLock(decisionInFlight)) return;
    setDecisionBusy(true);
    setDecisionError('');
    try {
      const updated = await source.approve(approvalTarget.id, comment.trim());
      setRecords((current) => current.map((record) => record.id === updated.id ? updated : record));
      setSessionDecidedIds((current) => current.includes(updated.id) ? current : [...current, updated.id]);
      emitToast(updated.approval_completes_workflow
        ? `${requestCode(updated.id)} approved and the workflow is complete.`
        : `${requestCode(updated.id)} approved and sent to the next approval stage.`);
      setApprovalTarget(null);
    } catch (reason: unknown) {
      const message = reason instanceof Error && reason.message ? reason.message : 'The request could not be approved. Please try again.';
      setDecisionError(message);
      emitToast(message, 'error');
    } finally {
      decisionInFlight.current = false;
      setDecisionBusy(false);
    }
  }

  async function submitReason(target: RequisitionRecord, action: 'return' | 'reject', reason: string) {
    if (!acquireApprovalDecisionLock(decisionInFlight)) throw new Error('A decision is already saving.');
    setDecisionBusy(true);
    try {
      const updated = action === 'return'
        ? await source.returnForRevision(target.id, reason)
        : await source.reject(target.id, reason);
      setRecords((current) => current.map((record) => record.id === updated.id ? updated : record));
      setSessionDecidedIds((current) => current.includes(updated.id) ? current : [...current, updated.id]);
      emitToast(action === 'return'
        ? `${requestCode(updated.id)} sent back for changes.`
        : `${requestCode(updated.id)} rejected.`);
    } finally {
      decisionInFlight.current = false;
      setDecisionBusy(false);
    }
  }

  const tabItems: { key: Tab; label: string; count: number | string }[] = [
    { key: 'all', label: 'All', count: allCount },
    { key: 'pending', label: 'Pending', count: pending.length },
    { key: 'approved', label: 'Approved', count: approved.length || '—' },
    { key: 'rejected', label: 'Rejected', count: rejected.length || '—' },
    { key: 'returned', label: 'Returned', count: returned.length || '—' },
  ];

  const renderRequest = (record: RequisitionRecord, compact = false) => (
    <div className={`approval-row ${compact ? 'approval-row-compact' : ''}`} key={record.id}>
      <div className="approval-request-id"><button className="approval-request-link" type="button" onClick={() => review(record)}>{requestCode(record.id)}</button></div>
      <div className="approval-request-info"><span className="approval-request-title">{record.title || itemTitle(record) || 'Untitled request'}</span><WorkActivitySummary record={record}/>{record.is_emergency && <span className="approval-urgent-badge">Emergency</span>}{statusOf(record) !== 'pending' && <span className={`approval-status status-${statusOf(record)}`}>{record.status_display || record.status.replaceAll('_', ' ')}</span>}{record.status === 'SUBMITTED' && (record.can_review === false || sessionDecidedIds.includes(record.id)) && <span className="approval-status status-pending">{record.current_level_name || (sessionDecidedIds.includes(record.id) ? 'Decision recorded this session' : 'In progress')}</span>}</div>
      {!compact && <span className="approval-department">{[record.department_name || 'Department not set', record.section_name].filter(Boolean).join(' / ')}</span>}
      {!reviewerMode && <span className="approval-amount">{formatMoney(requestAmount(record), { missing: 'Budget price unavailable' })}</span>}
      <span className={`approval-priority priority-${urgency(record).toLowerCase()}`}>{urgency(record)}</span>
      {!compact && <span className="approval-submitted">{submittedLabel(record)}</span>}
      {record.status === 'SUBMITTED' && record.can_review === true && !sessionDecidedIds.includes(record.id) && <ApprovalRowActions className="approval-actions" reference={requestCode(record.id)} approveLabel={labels.breadcrumb.startsWith('Reviewer') ? 'Forward to Approver' : 'Approve'}
        view={{ onClick: () => review(record) }}
        approve={{ disabled: decisionBusy, onClick: () => { setDecisionError(''); setApprovalTarget(record); } }}
        reject={{ disabled: decisionBusy, onClick: () => { setDecisionError(''); setRejectTarget(record); } }}
        returnForRevision={record.can_return === true ? { disabled: decisionBusy, onClick: () => { setDecisionError(''); setReturnTarget(record); } } : returnUnavailableHint ? { unavailable: true, hint: returnUnavailableHint } : undefined} />}
      {(record.status !== 'SUBMITTED' || record.can_review === false || sessionDecidedIds.includes(record.id)) && <ApprovalRowActions className="approval-actions" reference={requestCode(record.id)} view={{ onClick: () => review(record) }} />}
    </div>
  );

  const content = (
    <>
          <header className="approval-page-heading">
            <div>{showBreadcrumb && <p className="reviewer-breadcrumb">{labels.breadcrumb}</p>}<h1>{labels.title}</h1><p className="approval-page-description">{labels.description}</p>{departments.length > 0 && <p className="approval-department-context">Review queue: {departments.join(', ')}</p>}</div>
            {showApprovalHistory && <button className="approval-history-button" type="button" onClick={() => { setHistoryOpen(true); setHistoryRequestId(''); setApprovalHistory(null); setHistoryError(''); }}><LuHistory size={17} />View Approval History</button>}
          </header>
          {catalogueTable ? (
            // Every requisition goes through the catalogue workflow: one table for the reviewer.
            <CatalogueRequisitionsTable title="Requisitions" />
          ) : (
            <>
              <CatalogueDecisionQueue showFollowing />
              <CatalogueDecisionHistory />
            </>
          )}

          {showOlderQueue && <>
          {catalogueTable && <h2 className="mb-2 mt-2 text-lg font-semibold">Department requests (older workflow)</h2>}
          <nav className="approval-tabs" aria-label="Approval status">
            {tabItems.map((item) => <button type="button" key={item.key} className={tab === item.key ? 'is-active' : ''} onClick={() => setTab(item.key)}>{item.label} <span>({item.count})</span></button>)}
          </nav>
          <WorkActivityFilter filter={activity}/>

          <section className="approval-summary-grid" aria-label="Approval summary">
            <article className="approval-summary-card approval-metric-pending"><span className="approval-metric-icon"><LuFileText size={18} /></span><div><h2>Pending</h2><strong>{pending.length}</strong></div></article>
            <article className="approval-summary-card approval-metric-approved"><span className="approval-metric-icon"><LuCheck size={18} /></span><div><h2>Approved</h2><strong>{approved.length}</strong></div></article>
            <article className="approval-summary-card approval-metric-rejected"><span className="approval-metric-icon"><LuX size={18} /></span><div><h2>Rejected</h2><strong>{rejected.length}</strong></div></article>
            <article className="approval-summary-card approval-metric-returned"><span className="approval-metric-icon"><LuRotateCcw size={18} /></span><div><h2>Returned</h2><strong>{returned.length}</strong></div></article>
          </section>

          <section className="approval-toolbar" aria-label="Search, sort, and filter requests">
            <label className="approval-search"><LuSearch size={16} /><span className="sr-only">Search requests</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by request ID, title, supplier..." /><button type="button" aria-label="Clear search" onClick={() => setSearch('')}><LuX size={14} /></button></label>
            <label className="approval-sort" data-searchable-select-anchor><LuArrowUpDown size={15} /><span>Sort by:</span><SearchableSelect searchThreshold={0} panelMatchAnchor value={sort} onChange={(event) => setSort(event.target.value as typeof sort)}><option value="oldest">Oldest First</option><option value="newest">Newest First</option>{!reviewerMode && <><option value="highest">Highest Amount</option><option value="lowest">Lowest Amount</option></>}<option value="priority">Highest Priority</option></SearchableSelect></label>
            <div className="approval-filter-wrap"><button className={`approval-filter-button ${Object.values(filters).some(Boolean) ? 'has-filter' : ''}`} type="button" aria-expanded={filterOpen} onClick={() => { setDraftFilters(filters); setFilterOpen((open) => !open); }}><LuFilter size={16} />Filter{Object.values(filters).filter(Boolean).length > 0 && <span>{Object.values(filters).filter(Boolean).length}</span>}</button>
              {filterOpen && <div className="approval-filter-popover"><div className="approval-popover-heading"><strong>Filter requests</strong><button type="button" onClick={() => setFilterOpen(false)} aria-label="Close filters"><LuX size={15} /></button></div>
                <label>Department<SearchableSelect value={draftFilters.department} onChange={(event) => setDraftFilters({ ...draftFilters, department: event.target.value })}><option value="">All departments</option>{departments.map((department) => <option key={department}>{department}</option>)}</SearchableSelect></label>
                <label>Priority<SearchableSelect value={draftFilters.priority} onChange={(event) => setDraftFilters({ ...draftFilters, priority: event.target.value })}><option value="">All priorities</option>{['Urgent', 'High', 'Medium', 'Normal'].map((value) => <option key={value}>{value}</option>)}</SearchableSelect></label>
                <label>Status<SearchableSelect value={draftFilters.status} onChange={(event) => setDraftFilters({ ...draftFilters, status: event.target.value })}><option value="">All statuses</option>{[...new Set(allRecords.map((record) => record.status))].map((status) => <option key={status} value={status}>{status.replaceAll('_', ' ')}</option>)}</SearchableSelect></label>
                <label>Supplier / requester<input value={draftFilters.supplier} onChange={(event) => setDraftFilters({ ...draftFilters, supplier: event.target.value })} placeholder="Search name" /></label>
                <label>Request type<SearchableSelect value={draftFilters.requestType} onChange={(event) => setDraftFilters({ ...draftFilters, requestType: event.target.value })}><option value="">All request types</option>{[...new Set(records.map((record) => record.request_type_display).filter(Boolean))].map((type) => <option key={type}>{type}</option>)}</SearchableSelect></label>
                <label>Submitted within<SearchableSelect value={draftFilters.submitted} onChange={(event) => setDraftFilters({ ...draftFilters, submitted: event.target.value })}><option value="">Any time</option><option value="1">24 hours</option><option value="7">7 days</option><option value="30">30 days</option></SearchableSelect></label>
                <div className="approval-popover-actions"><button type="button" onClick={() => { setDraftFilters(emptyApprovalFilters); setFilters(emptyApprovalFilters); }}>Clear filters</button><button type="button" onClick={() => { setFilters(draftFilters); setFilterOpen(false); }}>Apply filters</button></div>
              </div>}
            </div>
          </section>

          <section className={`approval-table-card ${reviewerMode ? 'reviewer-approval-table' : ''}`} aria-label="Approval requests">
            <div className="approval-table-heading"><span>Request ID</span><span>Request Details</span><span>Department</span>{!reviewerMode && <span>Amount</span>}<span>Priority</span><span>Submitted</span><span>Actions</span></div>
            {loading ? <div className="approval-empty" role="status"><span className="approval-loading-indicator" aria-hidden="true" /><strong>Loading approvals…</strong></div> : queueError ? <div className="approval-modal-error" role="alert">{queueError}</div> : filtered.length ? filtered.map((record) => renderRequest(record)) : <div className="approval-empty"><LuFileText size={22} /><strong>{completedQueueUnavailable ? `No ${tab} records are available from the review queue.` : search || Object.values(filters).some(Boolean) ? 'No matching requests' : 'No approvals'}</strong><span>{completedQueueUnavailable ? 'Completed approvals are not available here yet.' : search || Object.values(filters).some(Boolean) ? 'Try changing your search or filters.' : 'Requests will appear here when they are available in your approval queue.'}</span></div>}
          </section>
          </>}

          {/* A div, not a footer: the shared app shell hides page footers. */}
          <div className="approval-footer"><span>{labels.footerTitle}</span><span>{labels.footerNote}</span></div>
        {approvalTarget && <ApprovalConfirmation
          busy={decisionBusy}
          error={decisionError}
          record={approvalTarget}
          portal dark={dark} confirmLabel={labels.breadcrumb.startsWith('Reviewer') ? 'Forward to Approver' : 'Approve'}
          onCancel={() => setApprovalTarget(null)}
          onConfirm={(comment) => void submitApproval(comment)}
        />}
        {returnTarget && <PurchaseRequestDecisionDialog decision="return" record={returnTarget} portal dark={dark}
          onClose={() => setReturnTarget(null)}
          onConfirm={(reason) => submitReason(returnTarget, 'return', reason)} />}
        {rejectTarget && <PurchaseRequestDecisionDialog decision="reject" record={rejectTarget} portal dark={dark}
          onClose={() => setRejectTarget(null)}
          onConfirm={(reason) => submitReason(rejectTarget, 'reject', reason)} />}

          {showApprovalHistory && historyOpen && createPortal(<div className={`approval-modal-backdrop ${dark ? 'theme-dark' : 'theme-light'}`} role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setHistoryOpen(false); }}>
            <section className="approval-history-modal" role="dialog" aria-modal="true" aria-labelledby="approval-history-title">
              <header><div><p>{labels.breadcrumb}</p><h2 id="approval-history-title">Approval History</h2><span>{showReviewerSafeHistory ? 'A record of requests you have reviewed and actioned.' : ''}</span></div><button type="button" onClick={() => { setHistoryOpen(false); setApprovalHistory(null); }} aria-label="Close history"><LuX size={18} /></button></header>
              <div className="approval-history-table">
                {showReviewerSafeHistory ? <>
                  {approvalHistory ? <div className="approval-history-detail">
                    <button type="button" className="approval-history-back" onClick={() => { setApprovalHistory(null); setHistoryError(''); }}>← Back to history</button>
                    <h3>{requestCode(approvalHistory.requisition)} · {approvalHistory.title}</h3>
                    <h4>Workflow stages</h4>
                    {approvalHistory.stages.length ? approvalHistory.stages.map((stage) => <div className="approval-history-row" key={`stage-${stage.id}`}><span><b>{stage.name}</b><small>{stage.role || 'Role not specified'}</small></span><span>{stage.state.replaceAll('_', ' ')}</span><span>{stage.approver || (stage.approver_id ? `User ID: ${stage.approver_id}` : '—')}</span><span>{stage.comment || '—'}</span><span>{formatDateTime(stage.acted_at)}</span></div>) : <div className="approval-empty">No workflow stages were returned.</div>}
                    <h4>Recorded actions</h4>
                    {approvalHistory.history.length ? approvalHistory.history.map((entry) => <div className="approval-history-row" key={`history-${entry.id}`}><span><b>{entry.stage || 'Stage unavailable'}</b><small>{entry.action}</small></span><span>{entry.action}</span><span>{entry.approver || (entry.approver_id ? `User ID: ${entry.approver_id}` : '—')}</span><span>{entry.details || '—'}</span><span>{formatDateTime(entry.timestamp)}</span></div>) : <div className="approval-empty">No approval actions have been recorded.</div>}
                  </div> : <>
                    <div className="approval-history-controls">
                      <SearchInput className="approval-history-search" aria-label="Search approval history" value={historySearch} onValueChange={(value) => { setHistorySearch(value); setHistoryPage(1); }} placeholder="Search by request name, item, supplier or description..." />
                      <label><span className="sr-only">Cost Center</span><SearchableSelect value={historyCostCentre} onChange={(event) => { setHistoryCostCentre(event.target.value); setHistoryPage(1); }}><option value="">All Cost Centers</option>{historyCostCentres.map((value) => <option key={value}>{value}</option>)}</SearchableSelect></label>
                      <label><span className="sr-only">Date range</span><SearchableSelect value={historyDateRange} onChange={(event) => { setHistoryDateRange(event.target.value); setHistoryPage(1); }}><option value="all">All Dates</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option><option value="365">Last year</option></SearchableSelect></label>
                      <label><span className="sr-only">Decision status</span><SearchableSelect value={historyStatus} onChange={(event) => { setHistoryStatus(event.target.value); setHistoryPage(1); }}><option value="all">All Status</option><option value="approved">Approved</option><option value="rejected">Rejected</option><option value="returned">Returned</option></SearchableSelect></label>
                    </div>
                    {historyLoading && <div className="approval-empty" role="status">Loading approval history…</div>}
                    {historyError && <div className="approval-modal-error" role="alert">{historyError}</div>}
                    {!historyLoading && <>
                      <div className="approval-decision-table-wrap"><div className="approval-decision-table">
                        <div className="approval-decision-heading"><span>Request</span><span>Cost Center</span><span>Type</span><span>Amount (UGX)</span><span>My Decision</span><span>Decision Date</span><span>Comments</span></div>
                        {pagedHistoryRows.map(({ record, decision, date, comments }) => <button className="approval-decision-row" key={record.id} type="button" onClick={() => { setHistoryLoading(true); setHistoryError(''); void requisitionsApi.approvalHistory(record.id).then(setApprovalHistory).catch((reason: unknown) => setHistoryError(reason instanceof Error ? reason.message : 'Approval history could not be loaded.')).finally(() => setHistoryLoading(false)); }}>
                          <span className="approval-decision-request"><span className="approval-decision-file"><LuFileText size={17}/></span><span><b>{record.title || itemTitle(record) || 'Untitled request'}</b><small>{requestCode(record.id)}</small></span></span><span>{record.cost_centre || record.budget_line_name || '—'}</span><span><i className={`approval-type-pill ${/service/i.test(record.request_type_display) ? 'is-service' : ''}`}>{record.request_type_display || '—'}</i></span><span>{formatMoney(requestAmount(record), { missing: '—' })}</span><span><i className={`approval-decision-pill is-${decision.toLowerCase()}`}>{decision}</i></span><span>{formatDateTime(date)}</span><span className="approval-decision-comment">{comments || '—'}</span>
                        </button>)}
                        {!pagedHistoryRows.length && <div className="approval-empty">{decisionHistoryRows.length ? 'No matching history records.' : 'No completed approval decisions are available yet.'}</div>}
                      </div></div>
                      <footer className="approval-history-pagination"><span>Showing {filteredHistoryRows.length ? (historyPage - 1) * historyPageSize + 1 : 0} – {Math.min(historyPage * historyPageSize, filteredHistoryRows.length)} of {filteredHistoryRows.length} records</span><div><button type="button" aria-label="Previous page" disabled={historyPage <= 1} onClick={() => setHistoryPage((page) => page - 1)}><LuChevronLeft size={16}/></button>{Array.from({ length: Math.min(historyPageCount, 3) }, (_, index) => { const page = historyPageCount <= 3 ? index + 1 : Math.min(Math.max(1, historyPage - 1), historyPageCount - 2) + index; return <button type="button" key={page} className={page === historyPage ? 'is-current' : ''} onClick={() => setHistoryPage(page)}>{page}</button>; })}<button type="button" aria-label="Next page" disabled={historyPage >= historyPageCount} onClick={() => setHistoryPage((page) => page + 1)}><LuChevronRight size={16}/></button></div></footer>
                    </>}
                  </>}
                </> : <>
                <label className="approval-history-lookup">Request ID<input type="number" min="1" value={historyRequestId} onChange={(event) => setHistoryRequestId(event.target.value)} placeholder="Enter request ID" /></label>
                <button type="button" disabled={historyLoading || !historyRequestId.trim()} onClick={() => void loadApprovalHistory()}>{historyLoading ? 'Loading history…' : 'Load history'}</button>
                {historyError && <div className="approval-modal-error" role="alert">{historyError}</div>}
                {historyLoading && <div className="approval-empty" role="status">Loading approval history…</div>}
                {!historyLoading && approvalHistory && <>
                  <h3>{requestCode(approvalHistory.requisition)} · {approvalHistory.title}</h3>
                  <h4>Workflow stages</h4>
                  {approvalHistory.stages.length ? approvalHistory.stages.map((stage) => <div className="approval-history-row" key={`stage-${stage.id}`}><span><b>{stage.name}</b><small>{stage.role || 'Role not specified'}</small></span><span>{stage.state.replaceAll('_', ' ')}</span><span>{stage.approver || (stage.approver_id ? `User ID: ${stage.approver_id}` : '—')}</span><span>{stage.comment || '—'}</span><span>{formatDateTime(stage.acted_at)}</span></div>) : <div className="approval-empty">No workflow stages were returned.</div>}
                  <h4>Recorded actions</h4>
                  {approvalHistory.history.length ? approvalHistory.history.map((entry) => <div className="approval-history-row" key={`history-${entry.id}`}><span><b>{entry.stage || 'Stage unavailable'}</b><small>{entry.action}</small></span><span>{entry.action}</span><span>{entry.approver || (entry.approver_id ? `User ID: ${entry.approver_id}` : '—')}</span><span>{entry.details || '—'}</span><span>{formatDateTime(entry.timestamp)}</span></div>) : <div className="approval-empty">No approval actions have been recorded.</div>}
                </>}
                {!historyLoading && !approvalHistory && !historyError && <div className="approval-empty">Enter a request reference to view its approval history.</div>}
                </>}
              </div>
              {!showReviewerSafeHistory && <p className="approval-history-note"></p>}
            </section>
          </div>, document.body)}
    </>
  );
  if (renderFrame) return renderFrame(content, pending.length);
  return (
    <ReviewerFrame
      dark={dark}
      toggleTheme={toggleTheme}
      activePage="approvals"
      approvalCount={pending.length}
      className="approvals-workspace"
      mainClassName="purchase-main approval-main"
    >
      {content}
    </ReviewerFrame>
  );
}
