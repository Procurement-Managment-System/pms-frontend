import { useEffect, useMemo, useRef, useState } from 'react';
import {
  LuArrowDownWideNarrow,
  LuArrowUpDown,
  LuCheck,
  LuDownload,
  LuFileText,
  LuFilter,
  LuHistory,
  LuSearch,
  LuX,
} from 'react-icons/lu';
import { DepartmentHeadHeader } from '../components/layout/DepartmentHeadHeader.tsx';
import { DepartmentHeadSidebar, type DepartmentHeadNavPage } from '../components/layout/DepartmentHeadSidebar.tsx';
import { ApprovalWorkflowStages } from '../components/department-head/ApprovalWorkflowStages.tsx';
import { requisitionsApi, type RequisitionApprovalHistory, type RequisitionRecord, type RequisitionTracking } from '../api/requisitions/requisitions.ts';
import { emitToast } from '../hooks/useToast.ts';
import { acquireApprovalDecisionLock, getReviewableApprovals } from '../utils/departmentHeadApprovals.ts';
import '../styles/department-head/createPurchaseRequest.css';
import '../styles/department-head/departmentApprovals.css';

type Tab = 'pending' | 'approved' | 'rejected' | 'returned' | 'all';
type Sort = 'oldest' | 'newest' | 'highest' | 'lowest' | 'priority';
type Filters = { department: string; priority: string; status: string; supplier: string; requestType: string; submitted: string };

const emptyFilters: Filters = { department: '', priority: '', status: '', supplier: '', requestType: '', submitted: '' };
const formatMoney = (amount: number | null) => amount === null ? 'Not provided' : `UGX ${new Intl.NumberFormat('en-UG').format(amount)}`;
const requestCode = (id: number) => `PR-${String(id).padStart(4, '0')}`;
const requestAmount = (record: RequisitionRecord): number | null => {
  if (!record.items.length || record.items.some((item) => item.unit_price == null)) return null;
  return record.items.reduce((sum, item) => sum + Number(item.unit_price) * item.quantity, 0);
};
const itemTitle = (record: RequisitionRecord) => record.items.map((item) => item.custom_name || item.catalogue_item_name || 'Catalogue item').filter(Boolean).join(', ');
const requestDate = (record: RequisitionRecord) => record.submitted_at || record.created_at;
const submittedLabel = (record: RequisitionRecord) => {
  const date = new Date(requestDate(record));
  if (Number.isNaN(date.getTime())) return '—';
  const hours = Math.max(0, Math.floor((Date.now() - date.getTime()) / 3_600_000));
  if (hours < 24) return `${hours}h ago`;
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' }).format(date);
};
const urgency = (record: RequisitionRecord) => record.is_emergency ? 'Urgent' : /high/i.test(record.category || '') ? 'High' : /medium/i.test(record.category || '') ? 'Medium' : 'Normal';
const statusOf = (record: RequisitionRecord): Tab | 'returned' => {
  if (record.status === 'APPROVED') return 'approved';
  if (record.status === 'REJECTED') return 'rejected';
  if (record.status === 'RETURNED_FOR_REVISION') return 'returned';
  return 'pending';
};

const historyDate = (value: string | null | undefined) => {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? '—'
    : new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
};

interface DepartmentHeadApprovalsPageProps {
  dark: boolean;
  toggleTheme: () => void;
  onOpenRequests: () => void;
  onOpenDashboard: () => void;
  onOpenBudgets?: () => void;
  onOpenReports?: () => void;
  onOpenProfile?: () => void;
  onOpenPurchaseOrders?: () => void;
  onOpenHelp?: () => void;
  onReviewRequest: (requestId: number) => void;
}

export function DepartmentHeadApprovalsPage({
  dark, toggleTheme, onOpenRequests, onOpenDashboard, onOpenPurchaseOrders,
  onOpenBudgets, onOpenReports, onOpenHelp, onOpenProfile, onReviewRequest,
}: DepartmentHeadApprovalsPageProps) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [records, setRecords] = useState<RequisitionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>('pending');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<Sort>('oldest');
  const [filterNow] = useState(() => Date.now());
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const [draftFilters, setDraftFilters] = useState<Filters>(emptyFilters);
  const [filterOpen, setFilterOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyRequestId, setHistoryRequestId] = useState('');
  const [approvalHistory, setApprovalHistory] = useState<RequisitionApprovalHistory | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState('');
  const [workflowById, setWorkflowById] = useState<Record<number, RequisitionTracking | null | 'loading'>>({});
  const [approvalTarget, setApprovalTarget] = useState<RequisitionRecord | null>(null);
  const [returnTarget, setReturnTarget] = useState<RequisitionRecord | null>(null);
  const [returnReason, setReturnReason] = useState('');
  const [rejectTarget, setRejectTarget] = useState<RequisitionRecord | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [decisionBusy, setDecisionBusy] = useState(false);
  const [decisionError, setDecisionError] = useState('');
  const decisionInFlight = useRef(false);
  const [sessionDecidedIds, setSessionDecidedIds] = useState<number[]>([]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    void requisitionsApi.listReview(search, 100, controller.signal)
      .then((items) => { if (!controller.signal.aborted) setRecords(items); })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) {
          setRecords([]);
          emitToast(reason instanceof Error ? reason.message : 'Approvals could not be loaded.', 'error');
        }
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [search]);

  const pending = useMemo(
    () => getReviewableApprovals(records).filter((record) => !sessionDecidedIds.includes(record.id)),
    [records, sessionDecidedIds],
  );
  const workflowRequests = useMemo(
    () => pending.slice().sort((a, b) => Number(b.is_emergency) - Number(a.is_emergency)).slice(0, 4),
    [pending],
  );
  useEffect(() => {
    const controller = new AbortController();
    workflowRequests.forEach((record) => {
      setWorkflowById((current) => ({ ...current, [record.id]: 'loading' }));
      void requisitionsApi.tracking(record.id, controller.signal)
        .then((tracking) => {
          if (!controller.signal.aborted) setWorkflowById((current) => ({ ...current, [record.id]: tracking }));
        })
        .catch(() => {
          if (!controller.signal.aborted) setWorkflowById((current) => ({ ...current, [record.id]: null }));
        });
    });
    return () => controller.abort();
  }, [workflowRequests]);
  const approved = useMemo(
    () => records.filter((record) => record.status === 'APPROVED'),
    [records],
  );
  const rejected = useMemo(() => records.filter((record) => record.status === 'REJECTED'), [records]);
  const returned = useMemo(() => records.filter((record) => record.status === 'RETURNED_FOR_REVISION'), [records]);
  const pendingAmounts = pending.map(requestAmount);
  const actionTotal = pendingAmounts.some((amount) => amount === null)
    ? null
    : pendingAmounts.reduce<number>((sum, amount) => sum + (amount ?? 0), 0);
  const displayedBase = tab === 'pending' ? pending : tab === 'approved' ? approved : tab === 'rejected' ? rejected : tab === 'returned' ? returned : records;
  const departments = useMemo(() => [...new Set(pending.map((record) => record.department_name).filter((name): name is string => Boolean(name)))].sort(), [pending]);
  const departmentShares = useMemo(() => departments.slice(0, 3).map((department) => {
    const departmentAmounts = pending.filter((record) => record.department_name === department).map(requestAmount);
    const amount = departmentAmounts.some((value) => value === null)
      ? null
      : departmentAmounts.reduce<number>((sum, value) => sum + (value ?? 0), 0);
    return { department, amount, share: actionTotal && amount !== null ? amount / actionTotal * 100 : 0 };
  }), [departments, pending, actionTotal]);
  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    const matches = displayedBase.filter((record) => {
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
  }, [displayedBase, filterNow, filters, search, sort]);
  const allCount = records.length;
  const sessionRemaining = pending.length;
  const sessionDecided = sessionDecidedIds.length;
  const sessionCapacity = sessionDecided + sessionRemaining;
  const sessionPercent = sessionCapacity ? Math.round(sessionDecided / sessionCapacity * 100) : 0;
  const completedQueueUnavailable = ['approved', 'rejected', 'returned'].includes(tab) && displayedBase.length === 0;

  const handleNavigation = (page: DepartmentHeadNavPage) => {
    setMobileNavOpen(false);
    if (page === 'overview') onOpenDashboard();
    else if (page === 'requests') onOpenRequests();
    else if (page === 'budgets') onOpenBudgets?.();
    else if (page === 'reports') onOpenReports?.();
    else if (page === 'purchase-orders') onOpenPurchaseOrders?.();
    else if (page === 'help') onOpenHelp?.();
    else if (page === 'profile') onOpenProfile?.();
  };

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

  async function submitApproval() {
    if (!approvalTarget || !acquireApprovalDecisionLock(decisionInFlight)) return;
    setDecisionBusy(true);
    setDecisionError('');
    try {
      const updated = await requisitionsApi.approve(approvalTarget.id);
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

  async function submitReturn() {
    if (!returnTarget || decisionInFlight.current) return;
    const reason = returnReason.trim();
    if (reason.length < 10) {
      setDecisionError('Enter a return reason of at least 10 characters.');
      return;
    }
    if (!acquireApprovalDecisionLock(decisionInFlight)) return;
    setDecisionBusy(true);
    setDecisionError('');
    try {
      const updated = await requisitionsApi.returnForRevision(returnTarget.id, reason);
      setRecords((current) => current.map((record) => record.id === updated.id ? updated : record));
      setSessionDecidedIds((current) => current.includes(updated.id) ? current : [...current, updated.id]);
      emitToast(`${requestCode(updated.id)} returned for revision. The requester can now see your reason.`);
      setReturnTarget(null);
      setReturnReason('');
    } catch (reason: unknown) {
      const message = reason instanceof Error && reason.message ? reason.message : 'The request could not be returned. Please try again.';
      setDecisionError(message);
      emitToast(message, 'error');
    } finally {
      decisionInFlight.current = false;
      setDecisionBusy(false);
    }
  }

  async function submitReject() {
    if (!rejectTarget || decisionInFlight.current) return;
    const reason = rejectReason.trim();
    if (reason.length < 10) {
      setDecisionError('Enter a rejection reason of at least 10 characters.');
      return;
    }
    if (!acquireApprovalDecisionLock(decisionInFlight)) return;
    setDecisionBusy(true);
    setDecisionError('');
    try {
      const updated = await requisitionsApi.reject(rejectTarget.id, reason);
      setRecords((current) => current.map((record) => record.id === updated.id ? updated : record));
      setSessionDecidedIds((current) => current.includes(updated.id) ? current : [...current, updated.id]);
      emitToast(`${requestCode(updated.id)} rejected. The requester can review the reason.`);
      setRejectTarget(null);
      setRejectReason('');
    } catch (reason) {
      const message = reason instanceof Error && reason.message ? reason.message : 'The request could not be rejected. Please try again.';
      setDecisionError(message);
      emitToast(message, 'error');
    } finally {
      decisionInFlight.current = false;
      setDecisionBusy(false);
    }
  }

  const tabItems: { key: Tab; label: string; count: number | string }[] = [
    { key: 'pending', label: 'Pending', count: pending.length },
    { key: 'approved', label: 'Approved', count: approved.length || '—' },
    { key: 'rejected', label: 'Rejected', count: rejected.length || '—' },
    { key: 'returned', label: 'Returned', count: returned.length || '—' },
    { key: 'all', label: 'All', count: allCount },
  ];

  const renderRequest = (record: RequisitionRecord, compact = false) => (
    <div className={`approval-row ${compact ? 'approval-row-compact' : ''}`} key={record.id}>
      <div className="approval-request-cell">
        <span className="approval-document-icon"><LuFileText size={18} /></span>
        <div className="min-w-0"><button className="approval-request-link" type="button" onClick={() => review(record)}>{requestCode(record.id)}</button><span className="approval-request-title">{record.title || itemTitle(record) || 'Untitled request'}</span>{record.is_emergency && <span className="approval-urgent-badge">Emergency</span>}{statusOf(record) !== 'pending' && <span className={`approval-status status-${statusOf(record)}`}>{record.status_display || record.status.replaceAll('_', ' ')}</span>}{record.status === 'SUBMITTED' && (record.can_review === false || sessionDecidedIds.includes(record.id)) && <span className="approval-status status-pending">{record.current_level_name || (sessionDecidedIds.includes(record.id) ? 'Decision recorded this session' : 'In progress')}</span>}</div>
      </div>
      {!compact && <span className="approval-department">{record.department_name || 'Department not set'}</span>}
      <span className="approval-amount">{formatMoney(requestAmount(record))}</span>
      <span className={`approval-priority priority-${urgency(record).toLowerCase()}`}>{urgency(record)}</span>
      {!compact && <span className="approval-submitted">{submittedLabel(record)}</span>}
      {record.status === 'SUBMITTED' && record.can_review === true && !sessionDecidedIds.includes(record.id) && <div className="approval-actions"><button className="approval-button-primary" type="button" disabled={decisionBusy} onClick={() => { setDecisionError(''); setApprovalTarget(record); }}><LuCheck size={14} />Approve</button><button className="approval-button-secondary" type="button" disabled={decisionBusy} onClick={() => { setDecisionError(''); setRejectReason(''); setRejectTarget(record); }}>Reject</button>{record.can_return === true && <button className="approval-button-secondary approval-return-button" type="button" disabled={decisionBusy} onClick={() => { setDecisionError(''); setReturnReason(''); setReturnTarget(record); }}>Return</button>}</div>}
      {(record.status !== 'SUBMITTED' || record.can_review === false || sessionDecidedIds.includes(record.id)) && <button className="approval-button-secondary" type="button" onClick={() => review(record)}>View</button>}
    </div>
  );

  return (
    <div className={`purchase-screen department-head-screen approvals-workspace ${dark ? 'theme-dark' : 'theme-light'}`}>
      <DepartmentHeadSidebar activePage="approvals" dark={dark} mobileOpen={mobileNavOpen} onCloseMobile={() => setMobileNavOpen(false)} toggleTheme={toggleTheme} approvalCount={pending.length} onNavigate={handleNavigation} />
      <div className="purchase-content">
        <DepartmentHeadHeader showSearchIcon searchPlaceholder="Search by name, request ID, supplier..." onOpenMenu={() => setMobileNavOpen((open) => !open)} onOpenProfile={onOpenProfile} />
        <main className="purchase-main approval-main">
          <header className="approval-page-heading">
            <div><p className="department-head-breadcrumb">Department Head / Approvals</p><h1>Approvals</h1><p className="approval-page-description">Review and approve department requests and purchase orders.</p>{departments.length > 0 && <p className="approval-department-context">Review queue: {departments.join(', ')}</p>}</div>
            <button className="approval-history-button" type="button" onClick={() => { setHistoryOpen(true); setHistoryRequestId(''); setApprovalHistory(null); setHistoryError(''); }}><LuHistory size={17} />View Approval History</button>
          </header>

          <nav className="approval-tabs" aria-label="Approval status">
            {tabItems.map((item) => <button type="button" key={item.key} className={tab === item.key ? 'is-active' : ''} onClick={() => setTab(item.key)}>{item.label} <span>({item.count})</span></button>)}
          </nav>

          <section className="approval-summary-grid" aria-label="Approval summary">
            <article className="approval-summary-card">
              <h2>Approval Status</h2>
              <div className="approval-donut-layout"><div className="approval-donut" style={{ '--approved': '0%', '--pending': '100%', '--rejected': '0%' } as React.CSSProperties} role="img" aria-label={`Completed department approval totals are unavailable. ${pending.length} requests currently await your review.`}><strong>—</strong></div><ul className="approval-legend"><li><i className="dot-approved" />Approved <b>{approved.length || '—'}</b></li><li><i className="dot-pending" />Pending <b>{pending.length}</b></li><li><i className="dot-rejected" />Rejected <b>{rejected.length || '—'}</b></li></ul></div>
              {/* <p className="approval-summary-foot">Completed totals are not included in the Department Head review queue.</p> */}
            </article>
            <article className="approval-summary-card">
              <h2>Pending Value</h2><strong className="approval-total">{formatMoney(actionTotal)}</strong><p className="approval-muted">Estimated value awaiting your decision</p>
              <div className="approval-category-percentages">{departmentShares.map(({ department, share }) => <span key={department} style={{ width: `${share}%` }}>{Math.round(share)}%</span>)}</div>
              <div className="approval-category-bar" aria-label="Pending requests by department">{departmentShares.map(({ department, amount, share }, index) => <span className={`category-${index + 1}`} key={department} style={{ width: `${share}%` }} title={`${department}: ${formatMoney(amount)}`} />)}</div>
              <div className="approval-category-legend">{departmentShares.map(({ department }, index) => <span key={department}><i className={`category-dot category-${index + 1}`} />{department}</span>)}</div>
              {/* {!departments.length && <p className="approval-muted">Department distribution appears when pending requests are available.</p>} */}
            </article>
            <article className="approval-summary-card approval-session-card">
              <h2>This Session</h2>
              <div className="approval-session-counts"><div><span>Resolved</span></div><div><span>Remaining</span></div></div>
              <div className="approval-gauge" role="img" aria-label={`${sessionPercent}% complete: ${sessionDecided} decisions confirmed and ${sessionRemaining} remaining in this page session`}>
                <svg viewBox="0 0 220 120" aria-hidden="true">{Array.from({ length: 15 }, (_, index) => {
                  const angle = Math.PI * (1 + index / 14);
                  const active = index < Math.round(sessionPercent / 100 * 15);
                  const innerRadius = 74;
                  const outerRadius = 85;
                  return <line key={index} x1={110 + Math.cos(angle) * innerRadius} y1={106 + Math.sin(angle) * innerRadius} x2={110 + Math.cos(angle) * outerRadius} y2={106 + Math.sin(angle) * outerRadius} stroke={active ? '#708678' : '#e5ebe8'} strokeWidth="9" strokeLinecap="round" />;
                })}</svg>
                <strong>{sessionPercent}%</strong><small className="gauge-caption">resolved</small><span className="gauge-min">{sessionDecided}</span><span className="gauge-max">{sessionRemaining}</span>
              </div>
            </article>
          </section>

          <section className="approval-toolbar" aria-label="Search, sort, and filter requests">
            <label className="approval-search"><LuSearch size={16} /><span className="sr-only">Search requests</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by request ID, title, supplier..." /><button type="button" aria-label="Clear search" onClick={() => setSearch('')}><LuX size={14} /></button></label>
            <label className="approval-sort"><LuArrowUpDown size={15} /><span>Sort by:</span><select value={sort} onChange={(event) => setSort(event.target.value as Sort)}><option value="oldest">Oldest First</option><option value="newest">Newest First</option><option value="highest">Highest Amount</option><option value="lowest">Lowest Amount</option><option value="priority">Highest Priority</option></select></label>
            <div className="approval-filter-wrap"><button className={`approval-filter-button ${Object.values(filters).some(Boolean) ? 'has-filter' : ''}`} type="button" aria-expanded={filterOpen} onClick={() => { setDraftFilters(filters); setFilterOpen((open) => !open); }}><LuFilter size={16} />Filter{Object.values(filters).filter(Boolean).length > 0 && <span>{Object.values(filters).filter(Boolean).length}</span>}</button>
              {filterOpen && <div className="approval-filter-popover"><div className="approval-popover-heading"><strong>Filter requests</strong><button type="button" onClick={() => setFilterOpen(false)} aria-label="Close filters"><LuX size={15} /></button></div>
                <label>Department<select value={draftFilters.department} onChange={(event) => setDraftFilters({ ...draftFilters, department: event.target.value })}><option value="">All departments</option>{departments.map((department) => <option key={department}>{department}</option>)}</select></label>
                <label>Priority<select value={draftFilters.priority} onChange={(event) => setDraftFilters({ ...draftFilters, priority: event.target.value })}><option value="">All priorities</option>{['Urgent', 'High', 'Medium', 'Normal'].map((value) => <option key={value}>{value}</option>)}</select></label>
                <label>Status<select value={draftFilters.status} onChange={(event) => setDraftFilters({ ...draftFilters, status: event.target.value })}><option value="">All statuses</option>{[...new Set(records.map((record) => record.status))].map((status) => <option key={status} value={status}>{status.replaceAll('_', ' ')}</option>)}</select></label>
                <label>Supplier / requester<input value={draftFilters.supplier} onChange={(event) => setDraftFilters({ ...draftFilters, supplier: event.target.value })} placeholder="Search name" /></label>
                <label>Request type<select value={draftFilters.requestType} onChange={(event) => setDraftFilters({ ...draftFilters, requestType: event.target.value })}><option value="">All request types</option>{[...new Set(records.map((record) => record.request_type_display).filter(Boolean))].map((type) => <option key={type}>{type}</option>)}</select></label>
                <label>Submitted within<select value={draftFilters.submitted} onChange={(event) => setDraftFilters({ ...draftFilters, submitted: event.target.value })}><option value="">Any time</option><option value="1">24 hours</option><option value="7">7 days</option><option value="30">30 days</option></select></label>
                <div className="approval-popover-actions"><button type="button" onClick={() => { setDraftFilters(emptyFilters); setFilters(emptyFilters); }}>Clear filters</button><button type="button" onClick={() => { setFilters(draftFilters); setFilterOpen(false); }}>Apply filters</button></div>
              </div>}
            </div>
          </section>

          <section className="approval-table-card" aria-label="Approval requests">
            <div className="approval-table-heading"><span>Request Details</span><span>Department</span><span>Amount</span><span>Priority</span><span>Submitted</span><span>Actions</span></div>
            {loading ? <div className="approval-empty" role="status"><span className="approval-loading-indicator" aria-hidden="true" /><strong>Loading approvals…</strong></div> : filtered.length ? filtered.map((record) => renderRequest(record)) : <div className="approval-empty"><LuFileText size={22} /><strong>{completedQueueUnavailable ? `No ${tab} records are available from the review queue.` : search || Object.values(filters).some(Boolean) ? 'No matching requests' : 'No approvals'}</strong><span>{completedQueueUnavailable ? 'GET /api/requisitions/review/ returns submitted requests only. A department-scoped completed-approvals endpoint is needed for these tabs.' : search || Object.values(filters).some(Boolean) ? 'Try changing your search or filters.' : 'Requests will appear here when they are available in your approval queue.'}</span></div>}
          </section>

          <section className="approval-pending-panel" aria-label="Pending approvals workflow">
            <header><div><h2>Pending Approvals ({pending.length})</h2><p>Requests currently assigned to your Department Head review queue.</p></div><span className="approval-live-count">{pending.length} open</span></header>
            {workflowRequests.length ? workflowRequests.map((record) => <div className="approval-workflow-row" key={record.id}>
              <div className="approval-workflow-request"><span className="approval-document-icon"><LuFileText size={17} /></span><div><button className="approval-request-link" type="button" onClick={() => onReviewRequest(record.id)}>{requestCode(record.id)}</button><span>{record.title || itemTitle(record)}</span><small>{record.department_name || 'Department'} · {formatMoney(requestAmount(record))}</small></div>{record.is_emergency && <span className="approval-urgent-badge">Urgent</span>}</div>
              <ApprovalWorkflowStages tracking={workflowById[record.id] === 'loading' ? null : workflowById[record.id] as RequisitionTracking | null | undefined} loading={workflowById[record.id] === undefined || workflowById[record.id] === 'loading'} />
              <div className="approval-actions">{record.can_review === true && <><button className="approval-button-primary" type="button" disabled={decisionBusy} onClick={() => { setDecisionError(''); setApprovalTarget(record); }}><LuCheck size={14} />Approve</button><button className="approval-button-secondary" type="button" disabled={decisionBusy} onClick={() => { setDecisionError(''); setRejectReason(''); setRejectTarget(record); }}>Reject</button>{record.can_return === true && <button className="approval-button-secondary approval-return-button" type="button" disabled={decisionBusy} onClick={() => { setDecisionError(''); setReturnReason(''); setReturnTarget(record); }}>Return</button>}</>}</div>
            </div>) : <div className="approval-empty approval-compact-empty">No requests are currently waiting for your decision.</div>}
            {pending.length > 4 && <button className="approval-show-all" type="button" onClick={() => { setTab('pending'); document.querySelector('.approval-table-card')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}>View all {pending.length} pending requests <LuArrowDownWideNarrow size={14} /></button>}
          </section>

          <footer className="approval-footer"><span>GreenHill PMS · Department Head Approvals</span><span>Only requests assigned to your approval authority can be reviewed.</span></footer>
        </main>
        {approvalTarget && <div className="approval-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !decisionBusy) setApprovalTarget(null); }}><section className="approval-decision-modal" role="dialog" aria-modal="true" aria-labelledby="approval-confirm-title"><header><div><p>Approve request</p><h2 id="approval-confirm-title">Confirm approval</h2></div><button type="button" onClick={() => setApprovalTarget(null)} disabled={decisionBusy} aria-label="Close approval confirmation"><LuX size={18} /></button></header><p>Approve <strong>{requestCode(approvalTarget.id)} · {approvalTarget.title || itemTitle(approvalTarget)}</strong>? The request will move to the next approval stage.</p>{decisionError && <p className="approval-modal-error" role="alert">{decisionError}</p>}<footer><button className="approval-button-secondary" type="button" disabled={decisionBusy} onClick={() => setApprovalTarget(null)}>Cancel</button><button className="approval-button-primary" type="button" disabled={decisionBusy} onClick={() => void submitApproval()}>{decisionBusy ? 'Approving…' : 'Confirm approval'}</button></footer></section></div>}
        {returnTarget && <div className="approval-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !decisionBusy) setReturnTarget(null); }}><section className="approval-decision-modal" role="dialog" aria-modal="true" aria-labelledby="approval-return-title"><header><div><p>Return request</p><h2 id="approval-return-title">Reason for return</h2></div><button type="button" onClick={() => setReturnTarget(null)} disabled={decisionBusy} aria-label="Close return dialog"><LuX size={18} /></button></header><p>Explain what needs correction for <strong>{requestCode(returnTarget.id)} · {returnTarget.title || itemTitle(returnTarget)}</strong>. The requester will see this reason with the returned status.</p><label className="approval-reason-field">Return reason<textarea autoFocus value={returnReason} maxLength={1000} rows={5} onChange={(event) => setReturnReason(event.target.value)} placeholder="Describe what needs correction…" /></label><div className="approval-reason-meta"><span>{returnReason.trim().length}/1000 characters (minimum 10)</span>{decisionError && <span role="alert">{decisionError}</span>}</div><footer><button className="approval-button-secondary" type="button" disabled={decisionBusy} onClick={() => setReturnTarget(null)}>Cancel</button><button className="approval-button-primary" type="button" disabled={decisionBusy || returnReason.trim().length < 10} onClick={() => void submitReturn()}>{decisionBusy ? 'Returning…' : 'Submit return'}</button></footer></section></div>}
        {rejectTarget && <div className="approval-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !decisionBusy) setRejectTarget(null); }}><section className="approval-decision-modal" role="dialog" aria-modal="true" aria-labelledby="approval-reject-title"><header><div><p>Reject request</p><h2 id="approval-reject-title">Reason for rejection</h2></div><button type="button" onClick={() => setRejectTarget(null)} disabled={decisionBusy} aria-label="Close rejection dialog"><LuX size={18} /></button></header><p>Explain why <strong>{requestCode(rejectTarget.id)} · {rejectTarget.title || itemTitle(rejectTarget)}</strong> is rejected. The requester will see this reason and may edit and resubmit it.</p><label className="approval-reason-field">Rejection reason<textarea autoFocus value={rejectReason} maxLength={1000} rows={5} onChange={(event) => setRejectReason(event.target.value)} placeholder="Describe why this request cannot proceed…" /></label><div className="approval-reason-meta"><span>{rejectReason.trim().length}/1000 characters (minimum 10)</span>{decisionError && <span role="alert">{decisionError}</span>}</div><footer><button className="approval-button-secondary" type="button" disabled={decisionBusy} onClick={() => setRejectTarget(null)}>Cancel</button><button className="approval-button-primary" type="button" disabled={decisionBusy || rejectReason.trim().length < 10} onClick={() => void submitReject()}>{decisionBusy ? 'Rejecting…' : 'Confirm rejection'}</button></footer></section></div>}
      </div>

          {historyOpen && <div className="approval-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setHistoryOpen(false); }}>
            <section className="approval-history-modal" role="dialog" aria-modal="true" aria-labelledby="approval-history-title">
              <header><div><p>Department Head / Approvals</p><h2 id="approval-history-title">Approval History</h2><span>Load history for a request you are authorized to view.</span></div><button type="button" onClick={() => setHistoryOpen(false)} aria-label="Close history"><LuX size={18} /></button></header>
              <div className="approval-history-table">
                <label className="approval-history-lookup">Request ID<input type="number" min="1" value={historyRequestId} onChange={(event) => setHistoryRequestId(event.target.value)} placeholder="Enter request ID" /></label>
                <button type="button" disabled={historyLoading || !historyRequestId.trim()} onClick={() => void loadApprovalHistory()}>{historyLoading ? 'Loading history…' : 'Load history'}</button>
                {historyError && <div className="approval-modal-error" role="alert">{historyError}</div>}
                {historyLoading && <div className="approval-empty" role="status">Loading approval history…</div>}
                {!historyLoading && approvalHistory && <>
                  <h3>{requestCode(approvalHistory.requisition)} · {approvalHistory.title}</h3>
                  <h4>Workflow stages</h4>
                  {approvalHistory.stages.length ? approvalHistory.stages.map((stage) => <div className="approval-history-row" key={`stage-${stage.id}`}><span><b>{stage.name}</b><small>{stage.role || 'Role not specified'}</small></span><span>{stage.state.replaceAll('_', ' ')}</span><span>{stage.approver || (stage.approver_id ? `User ID: ${stage.approver_id}` : '—')}</span><span>{stage.comment || '—'}</span><span>{historyDate(stage.acted_at)}</span></div>) : <div className="approval-empty">No workflow stages were returned.</div>}
                  <h4>Recorded actions</h4>
                  {approvalHistory.history.length ? approvalHistory.history.map((entry) => <div className="approval-history-row" key={`history-${entry.id}`}><span><b>{entry.stage || 'Stage unavailable'}</b><small>{entry.action}</small></span><span>{entry.action}</span><span>{entry.approver || (entry.approver_id ? `User ID: ${entry.approver_id}` : '—')}</span><span>{entry.details || '—'}</span><span>{historyDate(entry.timestamp)}</span></div>) : <div className="approval-empty">No approval actions have been recorded.</div>}
                </>}
                {!historyLoading && !approvalHistory && !historyError && <div className="approval-empty">Enter a request ID to load its backend approval history.</div>}
              </div>
              <p className="approval-history-note"><LuDownload size={13} />The backend permits Department Heads to view history for their own requests; other request histories may return a permission error.</p>
            </section>
          </div>}
    </div>
  );
}
