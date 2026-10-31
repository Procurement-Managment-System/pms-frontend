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
import { requisitionsApi, type RequisitionRecord } from '../api/requisitions/requisitions.ts';
import { emitToast } from '../hooks/useToast.ts';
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
  if (record.status === 'RETURNED_FOR_REVISION' || record.status === 'DRAFT') return 'returned';
  return 'pending';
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
  const [approvalTarget, setApprovalTarget] = useState<RequisitionRecord | null>(null);
  const [returnTarget, setReturnTarget] = useState<RequisitionRecord | null>(null);
  const [returnReason, setReturnReason] = useState('');
  const [rejectTarget, setRejectTarget] = useState<RequisitionRecord | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [decisionBusy, setDecisionBusy] = useState(false);
  const [decisionError, setDecisionError] = useState('');
  const decisionInFlight = useRef(false);
  const [sessionApprovedIds, setSessionApprovedIds] = useState<number[]>(() => {
    try {
      const ids: unknown = JSON.parse(window.sessionStorage.getItem('greenhill.department-head.approvals-completed') ?? '[]');
      return Array.isArray(ids) ? ids.filter((id): id is number => typeof id === 'number') : [];
    } catch { return []; }
  });

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    void requisitionsApi.listReview(search, 100, controller.signal, true)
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

  const pending = useMemo(() => records.filter((record) => record.status === 'SUBMITTED' && record.can_review === true), [records]);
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
  const distributionTotal = approved.length + pending.length + rejected.length;
  const approvedPercent = distributionTotal ? Math.round(approved.length / distributionTotal * 100) : 0;
  const sessionRemaining = pending.length;
  const sessionApproved = sessionApprovedIds.length;
  const sessionCapacity = sessionApproved + sessionRemaining;
  const sessionPercent = sessionCapacity ? Math.round(sessionApproved / sessionCapacity * 100) : 0;
  const historyRows = records.filter((record) => ['APPROVED', 'REJECTED', 'RETURNED_FOR_REVISION'].includes(record.status));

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

  async function submitApproval() {
    if (!approvalTarget || decisionInFlight.current) return;
    decisionInFlight.current = true;
    setDecisionBusy(true);
    setDecisionError('');
    try {
      const updated = await requisitionsApi.approve(approvalTarget.id, true);
      setRecords((current) => current.map((record) => record.id === updated.id ? { ...updated, can_review: false } : record));
      setSessionApprovedIds((current) => current.includes(updated.id) ? current : [...current, updated.id]);
      try {
        const key = 'greenhill.department-head.approvals-completed';
        const ids: unknown = JSON.parse(window.sessionStorage.getItem(key) ?? '[]');
        const completedIds = Array.isArray(ids) ? ids.filter((id): id is number => typeof id === 'number') : [];
        if (!completedIds.includes(updated.id)) window.sessionStorage.setItem(key, JSON.stringify([...completedIds, updated.id]));
      } catch { /* Keep the approval result even when session storage is unavailable. */ }
      emitToast(`${requestCode(updated.id)} approved and sent to the next approval stage.`);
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
    decisionInFlight.current = true;
    setDecisionBusy(true);
    setDecisionError('');
    try {
      const updated = await requisitionsApi.returnForRevision(returnTarget.id, reason, true);
      setRecords((current) => current.map((record) => record.id === updated.id ? updated : record));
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
    decisionInFlight.current = true;
    setDecisionBusy(true);
    setDecisionError('');
    try {
      const updated = await requisitionsApi.reject(rejectTarget.id, reason, true);
      setRecords((current) => current.map((record) => record.id === updated.id ? { ...updated, status: 'REJECTED', status_display: 'Rejected', can_review: false, can_return: false } : record));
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

  const tabItems: { key: Tab; label: string; count: number }[] = [
    { key: 'pending', label: 'Pending', count: pending.length },
    { key: 'approved', label: 'Approved', count: approved.length },
    { key: 'rejected', label: 'Rejected', count: rejected.length },
    { key: 'returned', label: 'Returned', count: returned.length },
    { key: 'all', label: 'All', count: allCount },
  ];

  const renderRequest = (record: RequisitionRecord, compact = false) => (
    <div className={`approval-row ${compact ? 'approval-row-compact' : ''}`} key={record.id}>
      <div className="approval-request-cell">
        <span className="approval-document-icon"><LuFileText size={18} /></span>
        <div className="min-w-0"><button className="approval-request-link" type="button" onClick={() => review(record)}>{requestCode(record.id)}</button><span className="approval-request-title">{record.title || itemTitle(record) || 'Untitled request'}</span>{record.is_emergency && <span className="approval-urgent-badge">Emergency</span>}{statusOf(record) !== 'pending' && <span className={`approval-status status-${statusOf(record)}`}>{record.status_display || record.status.replaceAll('_', ' ')}</span>}{record.status === 'SUBMITTED' && record.can_review === false && <span className="approval-status status-pending">{record.current_level_name || 'In progress'}</span>}</div>
      </div>
      {!compact && <span className="approval-department">{record.department_name || 'Department not set'}</span>}
      <span className="approval-amount">{formatMoney(requestAmount(record))}</span>
      <span className={`approval-priority priority-${urgency(record).toLowerCase()}`}>{urgency(record)}</span>
      {!compact && <span className="approval-submitted">{submittedLabel(record)}</span>}
      {record.status === 'SUBMITTED' && record.can_review && <div className="approval-actions"><button className="approval-button-primary" type="button" onClick={() => { setDecisionError(''); setApprovalTarget(record); }}><LuCheck size={14} />Approve</button><button className="approval-button-secondary" type="button" onClick={() => { setDecisionError(''); setRejectReason(''); setRejectTarget(record); }}>Reject</button>{record.can_return && <button className="approval-button-secondary approval-return-button" type="button" onClick={() => { setDecisionError(''); setReturnReason(''); setReturnTarget(record); }}>Return</button>}</div>}
      {(record.status !== 'SUBMITTED' || record.can_review === false) && <button className="approval-button-secondary" type="button" onClick={() => review(record)}>View</button>}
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
            <button className="approval-history-button" type="button" onClick={() => setHistoryOpen(true)}><LuHistory size={17} />View Approval History</button>
          </header>

          <nav className="approval-tabs" aria-label="Approval status">
            {tabItems.map((item) => <button type="button" key={item.key} className={tab === item.key ? 'is-active' : ''} onClick={() => setTab(item.key)}>{item.label} <span>({item.count})</span></button>)}
          </nav>

          <section className="approval-summary-grid" aria-label="Approval summary">
            <article className="approval-summary-card">
              <h2>Approval Status</h2>
              <div className="approval-donut-layout"><div className="approval-donut" style={{ '--approved': `${distributionTotal ? approved.length / distributionTotal * 100 : 0}%`, '--pending': `${distributionTotal ? pending.length / distributionTotal * 100 : 0}%`, '--rejected': `${distributionTotal ? rejected.length / distributionTotal * 100 : 0}%` } as React.CSSProperties} role="img" aria-label={`${approvedPercent}% approved from ${distributionTotal} decided or pending requests`}><strong>{approvedPercent}%</strong></div><ul className="approval-legend"><li><i className="dot-approved" />Approved <b>{approved.length}</b></li><li><i className="dot-pending" />Pending <b>{pending.length}</b></li><li><i className="dot-rejected" />Rejected <b>{rejected.length}</b></li></ul></div>
              <p className="approval-summary-foot">{allCount} total requests · {returned.length} returned for changes</p>
            </article>
            <article className="approval-summary-card">
              <h2>Pending Value</h2><strong className="approval-total">{formatMoney(actionTotal)}</strong><p className="approval-muted">Estimated value awaiting your decision</p>
              <div className="approval-category-percentages">{departmentShares.map(({ department, share }) => <span key={department} style={{ width: `${share}%` }}>{Math.round(share)}%</span>)}</div>
              <div className="approval-category-bar" aria-label="Pending requests by department">{departmentShares.map(({ department, amount, share }, index) => <span className={`category-${index + 1}`} key={department} style={{ width: `${share}%` }} title={`${department}: ${formatMoney(amount)}`} />)}</div>
              <div className="approval-category-legend">{departmentShares.map(({ department }, index) => <span key={department}><i className={`category-dot category-${index + 1}`} />{department}</span>)}</div>
              {!departments.length && <p className="approval-muted">Department distribution appears when pending requests are available.</p>}
            </article>
            <article className="approval-summary-card approval-session-card">
              <h2>This Session</h2>
              <div className="approval-session-counts"><div><span>Approved</span><strong>{sessionApproved}</strong></div><div><span>Remaining</span><strong>{sessionRemaining}</strong></div></div>
              <div className="approval-gauge" role="img" aria-label={`${sessionPercent}% complete: ${sessionApproved} approved and ${sessionRemaining} remaining in this browser session`}>
                <svg viewBox="0 0 220 120" aria-hidden="true"><path className="gauge-track" pathLength="100" d="M 18 106 A 92 92 0 0 1 202 106" /><path className="gauge-value" pathLength="100" strokeDasharray="100" strokeDashoffset={100 - sessionPercent} d="M 18 106 A 92 92 0 0 1 202 106" /></svg>
                <strong>{sessionPercent}%</strong><span className="gauge-min">0</span><span className="gauge-max">{sessionCapacity}</span>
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
            {loading ? <div className="approval-empty" role="status"><span className="approval-loading-indicator" aria-hidden="true" /><strong>Loading approvals…</strong></div> : filtered.length ? filtered.map((record) => renderRequest(record)) : <div className="approval-empty"><LuFileText size={22} /><strong>{search || Object.values(filters).some(Boolean) ? 'No matching requests' : 'No approvals'}</strong><span>{search || Object.values(filters).some(Boolean) ? 'Try changing your search or filters.' : 'Approval requests will appear here after a request is submitted for review.'}</span></div>}
          </section>

          <section className="approval-pending-panel" aria-label="Pending approvals workflow">
            <header><div><h2>Pending Approvals ({pending.length})</h2><p>Requests currently assigned to your Department Head review queue.</p></div><span className="approval-live-count">{pending.length} open</span></header>
            {pending.length ? pending.slice().sort((a, b) => Number(b.is_emergency) - Number(a.is_emergency)).slice(0, 4).map((record) => <div className="approval-workflow-row" key={record.id}>
              <div className="approval-workflow-request"><span className="approval-document-icon"><LuFileText size={17} /></span><div><button className="approval-request-link" type="button" onClick={() => onReviewRequest(record.id)}>{requestCode(record.id)}</button><span>{record.title || itemTitle(record)}</span><small>{record.department_name || 'Department'} · {formatMoney(requestAmount(record))}</small></div>{record.is_emergency && <span className="approval-urgent-badge">Urgent</span>}</div>
              <div className="approval-steps" aria-label={`Requester completed, ${record.current_level_name || 'Department Head'} current, Finance and Procurement pending`}><span className="step-done"><i>✓</i>Requester</span><b /><span className="step-current"><i>•</i>{record.current_level_name || 'Department Head'}</span><b /><span><i>3</i>Finance</span><b /><span><i>4</i>Procurement</span></div>
              <div className="approval-actions"><button className="approval-button-primary" type="button" onClick={() => { setDecisionError(''); setApprovalTarget(record); }}><LuCheck size={14} />Approve</button><button className="approval-button-secondary approval-return-button" type="button" onClick={() => { setDecisionError(''); setReturnReason(''); setReturnTarget(record); }}>Return</button></div>
            </div>) : <div className="approval-empty approval-compact-empty">No requests are currently waiting for your decision.</div>}
            {pending.length > 4 && <button className="approval-show-all" type="button" onClick={() => { setTab('pending'); document.querySelector('.approval-table-card')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}>View all {pending.length} pending requests <LuArrowDownWideNarrow size={14} /></button>}
          </section>

          <footer className="approval-footer"><span>GreenHill PMS · Department Head Approvals</span><span>Only requests assigned to your approval authority can be reviewed.</span></footer>
        </main>
        {approvalTarget && <div className="approval-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !decisionBusy) setApprovalTarget(null); }}><section className="approval-decision-modal" role="dialog" aria-modal="true" aria-labelledby="approval-confirm-title"><header><div><p>Approve request</p><h2 id="approval-confirm-title">Confirm approval</h2></div><button type="button" onClick={() => setApprovalTarget(null)} disabled={decisionBusy} aria-label="Close approval confirmation"><LuX size={18} /></button></header><p>Approve <strong>{requestCode(approvalTarget.id)} · {approvalTarget.title || itemTitle(approvalTarget)}</strong>? The request will move to the next approval stage.</p>{decisionError && <p className="approval-modal-error" role="alert">{decisionError}</p>}<footer><button className="approval-button-secondary" type="button" disabled={decisionBusy} onClick={() => setApprovalTarget(null)}>Cancel</button><button className="approval-button-primary" type="button" disabled={decisionBusy} onClick={() => void submitApproval()}>{decisionBusy ? 'Approving…' : 'Confirm approval'}</button></footer></section></div>}
        {returnTarget && <div className="approval-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !decisionBusy) setReturnTarget(null); }}><section className="approval-decision-modal" role="dialog" aria-modal="true" aria-labelledby="approval-return-title"><header><div><p>Return request</p><h2 id="approval-return-title">Reason for return</h2></div><button type="button" onClick={() => setReturnTarget(null)} disabled={decisionBusy} aria-label="Close return dialog"><LuX size={18} /></button></header><p>Explain what needs correction for <strong>{requestCode(returnTarget.id)} · {returnTarget.title || itemTitle(returnTarget)}</strong>. The requester will see this reason with the returned status.</p><label className="approval-reason-field">Return reason<textarea autoFocus value={returnReason} maxLength={1000} rows={5} onChange={(event) => setReturnReason(event.target.value)} placeholder="Describe what needs correction…" /></label><div className="approval-reason-meta"><span>{returnReason.trim().length}/1000 characters (minimum 10)</span>{decisionError && <span role="alert">{decisionError}</span>}</div><footer><button className="approval-button-secondary" type="button" disabled={decisionBusy} onClick={() => setReturnTarget(null)}>Cancel</button><button className="approval-button-primary" type="button" disabled={decisionBusy || returnReason.trim().length < 10} onClick={() => void submitReturn()}>{decisionBusy ? 'Returning…' : 'Submit return'}</button></footer></section></div>}
        {rejectTarget && <div className="approval-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !decisionBusy) setRejectTarget(null); }}><section className="approval-decision-modal" role="dialog" aria-modal="true" aria-labelledby="approval-reject-title"><header><div><p>Reject request</p><h2 id="approval-reject-title">Reason for rejection</h2></div><button type="button" onClick={() => setRejectTarget(null)} disabled={decisionBusy} aria-label="Close rejection dialog"><LuX size={18} /></button></header><p>Explain why <strong>{requestCode(rejectTarget.id)} · {rejectTarget.title || itemTitle(rejectTarget)}</strong> is rejected. The requester will see this reason and may edit and resubmit it.</p><label className="approval-reason-field">Rejection reason<textarea autoFocus value={rejectReason} maxLength={1000} rows={5} onChange={(event) => setRejectReason(event.target.value)} placeholder="Describe why this request cannot proceed…" /></label><div className="approval-reason-meta"><span>{rejectReason.trim().length}/1000 characters (minimum 10)</span>{decisionError && <span role="alert">{decisionError}</span>}</div><footer><button className="approval-button-secondary" type="button" disabled={decisionBusy} onClick={() => setRejectTarget(null)}>Cancel</button><button className="approval-button-primary" type="button" disabled={decisionBusy || rejectReason.trim().length < 10} onClick={() => void submitReject()}>{decisionBusy ? 'Rejecting…' : 'Confirm rejection'}</button></footer></section></div>}
      </div>

          {historyOpen && <div className="approval-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setHistoryOpen(false); }}><section className="approval-history-modal" role="dialog" aria-modal="true" aria-labelledby="approval-history-title"><header><div><p>Department Head / Approvals</p><h2 id="approval-history-title">Approval History</h2><span>Previous decisions available in the current request list.</span></div><button type="button" onClick={() => setHistoryOpen(false)} aria-label="Close history"><LuX size={18} /></button></header><div className="approval-history-table"><div className="approval-history-head"><span>Request</span><span>Department</span><span>Amount</span><span>Decision</span><span>Comments</span><span>Decision date</span><span>Action</span></div>{historyRows.length ? historyRows.map((record) => <div className="approval-history-row" key={record.id}><span><b>{requestCode(record.id)}</b><small>{record.title}</small></span><span>{record.department_name || '—'}</span><span>{formatMoney(requestAmount(record))}</span><span className={`approval-status status-${statusOf(record)}`}>{record.status_display || record.status.replaceAll('_', ' ')}</span><span>{record.return_reason || record.comments || '—'}</span><span>{new Date(record.updated_at || requestDate(record)).toLocaleDateString('en-GB')}</span><button type="button" onClick={() => { setHistoryOpen(false); review(record); }}>Details</button></div>) : <div className="approval-empty">No completed or returned decisions are available in this list.</div>}</div><p className="approval-history-note"><LuDownload size={13} />The history shows only records and comments provided by the existing requisition data.</p></section></div>}
    </div>
  );
}
