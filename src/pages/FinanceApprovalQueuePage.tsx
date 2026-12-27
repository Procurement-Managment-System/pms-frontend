import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { WorkActivitySummary, WorkActivityFilter, useWorkActivityFilter } from '../components/shared/WorkActivity.tsx';
import { LuArrowDownToLine, LuCalendarDays, LuChevronDown, LuFileText, LuFilter, LuRefreshCw } from 'react-icons/lu';
import { requisitionsApi, type RequisitionRecord } from '../api/requisitions/requisitions.ts';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import { BudgetSubmissions } from '../components/budget-holder/BudgetSubmissions.tsx';
import RequestDetailsPage from './RequestDetailsPage.tsx';
import '../styles/financeApprovalQueue.css';
import { FinanceAlert } from '../components/finance/FinanceAlert.tsx';
import { AwardBudgetRevisionQueue } from '../components/finance/AwardBudgetRevisionQueue.tsx';
import { CatalogueDecisionQueue } from '../components/approvals/CatalogueDecisionQueue.tsx';
import { formatDate, formatMoney } from '../lib/format/index.ts';
import { requisitionLinesTotal } from '../lib/requisitions/index.ts';
import { Badge, SearchInput } from '../design-system/ui/index.ts';
import { downloadCsv } from '../api/reports/tabularExport.ts';

type FinanceFilter = 'Pending' | 'All requests' | 'Approved' | 'Returned' | 'Rejected';
type FinanceOutcome = 'Approved' | 'Rejected' | 'Returned';
type BudgetFilter = 'all' | 'over' | 'within' | 'pending';
type BudgetInfo = { key: BudgetFilter | 'none' | 'unavailable'; label: string };

const tabs: FinanceFilter[] = ['Pending', 'All requests', 'Approved', 'Returned', 'Rejected'];
const requestCode = (id: number) => 'REQ-' + String(id).padStart(4, '0');

function serverOutcome(record: RequisitionRecord): FinanceOutcome | null {
  if (record.status === 'APPROVED' || record.status === 'VERIFIED') return 'Approved';
  if (record.status === 'REJECTED') return 'Rejected';
  if (record.status === 'RETURNED' || record.status === 'RETURNED_FOR_REVISION') return 'Returned';
  return null;
}

export function FinanceApprovalQueuePage() {
  const [records, setRecords] = useState<RequisitionRecord[]>([]);
  const activity = useWorkActivityFilter(records);
  const [reviewDetails, setReviewDetails] = useState<Record<number, RequisitionRecord>>({});
  const [budgetDetailErrors, setBudgetDetailErrors] = useState<Record<number, string>>({});
  const requestedBudgetDetails = useRef(new Set<number>());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<FinanceFilter>('Pending');
  const [departmentFilter, setDepartmentFilter] = useState('all');
  const [budgetFilter, setBudgetFilter] = useState<BudgetFilter>('all');
  const [oldestFirst, setOldestFirst] = useState(false);
  const [showMoreFilters, setShowMoreFilters] = useState(false);
  const [receivedFrom, setReceivedFrom] = useState('');
  const [receivedTo, setReceivedTo] = useState('');
  const [detailId, setDetailId] = useState<number | null>(null);
  const [notice, setNotice] = useState('');
  const [outcomes, setOutcomes] = useState<Record<number, FinanceOutcome>>({});
  const [votedIds, setVotedIds] = useState<number[]>([]);

  useEffect(() => {
    const controller = new AbortController();
    void requisitionsApi.listForReview(controller.signal)
      .then((items) => {
        if (!controller.signal.aborted) {
          requestedBudgetDetails.current.clear();
          setReviewDetails({});
          setBudgetDetailErrors({});
          setRecords(items);
        }
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Finance approvals could not be loaded.');
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [revision]);

  function refresh() {
    setLoading(true);
    setError('');
    setRevision((value) => value + 1);
  }

  useEffect(() => {
    const missing = records.filter((record) =>
      record.status === 'SUBMITTED'
      && !reviewDetails[record.id]
      && !requestedBudgetDetails.current.has(record.id),
    );
    if (!missing.length) return;
    const controller = new AbortController();
    missing.forEach((record) => requestedBudgetDetails.current.add(record.id));
    void Promise.all(missing.map(async (record) => {
      try {
        return { id: record.id, detail: await requisitionsApi.getFinanceReview(record.id, controller.signal) };
      } catch (cause: unknown) {
        return { id: record.id, error: cause instanceof Error ? cause.message : 'Department budget details could not be loaded.' };
      }
    })).then((results) => {
      if (controller.signal.aborted) return;
      const nextDetails: Record<number, RequisitionRecord> = {};
      const nextErrors: Record<number, string> = {};
      results.forEach((result) => {
        if (result.detail) nextDetails[result.id] = result.detail;
        else nextErrors[result.id] = result.error || 'Department budget details could not be loaded.';
      });
      setReviewDetails((current) => ({ ...current, ...nextDetails }));
      setBudgetDetailErrors((current) => ({ ...current, ...nextErrors }));
    });
    return () => controller.abort();
  }, [records, reviewDetails]);

  const getOutcome = useCallback((record: RequisitionRecord) => outcomes[record.id] || serverOutcome(record), [outcomes]);
  const getBudgetInfo = useCallback((record: RequisitionRecord): BudgetInfo => {
    const details = reviewDetails[record.id] || record;
    const budget = details.department_budget;
    if (!budget) {
      if (budgetDetailErrors[record.id]) return { key: 'unavailable', label: 'Unavailable' };
      return { key: 'pending', label: record.status === 'SUBMITTED' ? 'Checking budget' : 'Pending check' };
    }
    if (!budget.has_budget) return { key: 'none', label: 'No allocation' };
    if (budget.exceeds_available) return { key: 'over', label: 'Over budget' };
    if (budget.available_after_request == null) return { key: 'pending', label: 'Pending check' };
    return { key: 'within', label: 'Within budget' };
  }, [budgetDetailErrors, reviewDetails]);

  const pending = useMemo(() => records.filter((record) =>
    record.status === 'SUBMITTED' && !getOutcome(record),
  ), [records, getOutcome]);
  const pendingValueItems = pending.map(requisitionLinesTotal);
  const pendingValue = pendingValueItems.every((value) => value != null)
    ? pendingValueItems.reduce<number>((sum, value) => sum + (value || 0), 0)
    : null;
  const pendingDepartments = new Set(pending.map((record) => record.department_name).filter(Boolean));
  const departments = useMemo(() => [...new Set(records.map((record) => record.department_name || '').filter(Boolean))].sort((a, b) => a.localeCompare(b)), [records]);

  const counts = useMemo(() => ({
    Pending: pending.length,
    'All requests': records.length,
    Approved: records.filter((record) => getOutcome(record) === 'Approved').length,
    Returned: records.filter((record) => getOutcome(record) === 'Returned').length,
    Rejected: records.filter((record) => getOutcome(record) === 'Rejected').length,
  }), [records, pending.length, getOutcome]);

  const displayed = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return records.filter((record) => {
      if (!activity.matches(record)) return false;
      const outcome = getOutcome(record);
      const isPending = record.status === 'SUBMITTED' && !outcome;
      if (statusFilter === 'Pending' && !isPending) return false;
      if (statusFilter === 'Approved' && outcome !== 'Approved') return false;
      if (statusFilter === 'Returned' && outcome !== 'Returned') return false;
      if (statusFilter === 'Rejected' && outcome !== 'Rejected') return false;
      if (departmentFilter !== 'all' && (record.department_name || '') !== departmentFilter) return false;
      const budget = getBudgetInfo(record);
      if (budgetFilter === 'over' && budget.key !== 'over') return false;
      if (budgetFilter === 'within' && budget.key !== 'within') return false;
      if (budgetFilter === 'pending' && !['pending', 'none', 'unavailable'].includes(budget.key)) return false;
      const received = (record.submitted_at || record.created_at || '').slice(0, 10);
      if (receivedFrom && received < receivedFrom) return false;
      if (receivedTo && received > receivedTo) return false;
      const searchable = [requestCode(record.id), record.title, record.department_name, record.requester_name, record.cost_centre]
        .filter(Boolean).join(' ').toLocaleLowerCase();
      return !query || searchable.includes(query);
    }).sort((left, right) => {
      const leftDate = new Date(left.submitted_at || left.created_at).getTime();
      const rightDate = new Date(right.submitted_at || right.created_at).getTime();
      return oldestFirst ? leftDate - rightDate : rightDate - leftDate;
    });
  }, [activity.matches, records, getOutcome, statusFilter, departmentFilter, budgetFilter, receivedFrom, receivedTo, search, oldestFirst, getBudgetInfo]);

  if (detailId !== null) {
    return <DashboardPageLayout
      eyebrow="Finance / Approvals / Review"
      title="Review request"
      description="Review request information, workflow progress, budget details, items and supporting documents."
      className="finance-dashboard"
      controls={<button type="button" className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-panel px-3 text-xs font-semibold" onClick={refresh}><LuRefreshCw size={14} />Refresh queue</button>}
    >
      <RequestDetailsPage
        requestId={String(detailId)}
        onBack={() => { setDetailId(null); refresh(); }}
        onEditReturned={() => undefined}
        beforeApprove={async (requestId) => {
          const validation = await requisitionsApi.validateFinanceBudget(requestId);
          if (!validation.is_sufficient) {
            throw new Error(validation.message || 'Available budget is insufficient for this request.');
          }
        }}
        canReview={records.find((record) => record.id === detailId)?.can_review === true && !votedIds.includes(detailId)}
        canReturn={records.find((record) => record.id === detailId)?.can_review === true && !votedIds.includes(detailId)}
        sharedRequestAccess
        reviewMode={records.find((record) => record.id === detailId)?.can_review === true && !votedIds.includes(detailId)}
        showTrackingApprovalHistory
        withoutAuth={false}
        onDecisionSaved={(decision, id) => {
          if (decision === 'APPROVED') {
            setVotedIds((current) => current.includes(id) ? current : [...current, id]);
            setNotice(requestCode(id) + ' approval recorded. The workflow has been updated.');
          } else {
            const outcome = decision === 'REJECTED' ? 'Rejected' : 'Returned';
            setOutcomes((current) => ({ ...current, [id]: outcome }));
            setNotice(requestCode(id) + ' ' + outcome.toLowerCase() + ' successfully.');
          }
          refresh();
        }}
        approvalReviewDesign
      />
    </DashboardPageLayout>;
  }

  return <DashboardPageLayout
    eyebrow="Finance workspace"
    title="Approvals"
    description=""
    className="finance-dashboard finance-approval-page"
    controls={<button type="button" className="faq-export" onClick={() => downloadCsv(
      'finance-request-approvals',
      ['Request', 'Department', 'Requester', 'Amount', 'Budget check', 'Received'],
      displayed.map((record) => [
        requestCode(record.id),
        record.department_name || '',
        record.requester_name || '',
        requisitionLinesTotal(record) ?? '',
        getBudgetInfo(record).label,
        formatDate(record.submitted_at || record.created_at),
      ]),
    )}><LuArrowDownToLine size={14} />Export list</button>}
  >
    {error && <FinanceAlert tone="error"><div className="flex flex-wrap items-center justify-between gap-2"><span>{error}</span><button type="button" className="font-semibold underline" onClick={refresh}>Retry</button></div></FinanceAlert>}
    {notice && <FinanceAlert tone="success">{notice}</FinanceAlert>}
    <WorkActivityFilter filter={activity}/>
    {/* Catalogue requests reach Finance after the school or shop approver. */}
    <CatalogueDecisionQueue />
    <AwardBudgetRevisionQueue />

    <section className="faq-summary" aria-label="Finance approval summary">
      <span className="faq-summary-icon"><LuFileText size={22} aria-hidden="true" /></span>
      <div className="faq-summary-pending">
        <span className="faq-label">Pending requests</span>
        <strong>{loading ? '…' : pending.length}</strong>
        <span className="faq-caption">request{pending.length === 1 ? '' : 's'} awaiting a Finance decision</span>
      </div>
      <div className="faq-summary-value">
        <span className="faq-label">Total value in review</span>
        <strong>{loading ? '…' : pendingValue == null ? 'Pricing incomplete' : formatMoney(pendingValue)}</strong>
        <span className="faq-caption">Across {pendingDepartments.size} department{pendingDepartments.size === 1 ? '' : 's'}</span>
      </div>
    </section>

    <section className="faq-card" aria-label="Request approvals">
      <div className="faq-card-heading">
        <div>
          <h2>Request approvals</h2>

        </div>
        <button type="button" className="faq-sort" onClick={() => setOldestFirst((value) => !value)} aria-label="Change request sorting">
          {oldestFirst ? 'Oldest first' : 'Newest first'} <LuChevronDown size={14} />
        </button>
      </div>

      <div className="faq-tabs" role="tablist" aria-label="Request approval status">
        {tabs.map((tab) => <button
          key={tab}
          type="button"
          role="tab"
          aria-selected={statusFilter === tab}
          className={statusFilter === tab ? 'is-active' : ''}
          onClick={() => setStatusFilter(tab)}
        >{tab} ({loading ? '…' : counts[tab]})</button>)}
      </div>

      <div className="faq-filters" aria-label="Filter requests">
        <SearchInput value={search} onValueChange={setSearch} placeholder="Search by request, ID or requester" aria-label="Search by request, ID or requester" />
        <label className="faq-select-wrap"><span className="sr-only">Department</span>
          <select value={departmentFilter} onChange={(event) => setDepartmentFilter(event.target.value)} aria-label="Filter by department">
            <option value="all">All departments</option>
            {departments.map((department) => <option key={department} value={department}>{department}</option>)}
          </select><LuChevronDown size={14} aria-hidden="true" />
        </label>
        <label className="faq-select-wrap"><span className="sr-only">Budget status</span>
          <select value={budgetFilter} onChange={(event) => setBudgetFilter(event.target.value as BudgetFilter)} aria-label="Filter by budget status">
            <option value="all">All budget statuses</option>
            <option value="over">Over budget</option>
            <option value="within">Within budget</option>
            <option value="pending">Pending check</option>
          </select><LuChevronDown size={14} aria-hidden="true" />
        </label>
        <button type="button" className={'faq-more-filters' + (showMoreFilters ? ' is-open' : '')} onClick={() => setShowMoreFilters((value) => !value)} aria-expanded={showMoreFilters}>
          <LuFilter size={14} />More filters
        </button>
      </div>

      {showMoreFilters && <div className="faq-date-filters">
        <label><span>Received from</span><span className="faq-date-input"><LuCalendarDays size={14} /><input type="date" value={receivedFrom} onChange={(event) => setReceivedFrom(event.target.value)} /></span></label>
        <label><span>Received to</span><span className="faq-date-input"><LuCalendarDays size={14} /><input type="date" value={receivedTo} onChange={(event) => setReceivedTo(event.target.value)} /></span></label>
        <button type="button" onClick={() => { setReceivedFrom(''); setReceivedTo(''); }}>Clear dates</button>
      </div>}

      <div className="faq-result-count" aria-live="polite">{loading ? 'Loading requests…' : displayed.length + ' request' + (displayed.length === 1 ? '' : 's')}</div>
      <div className="faq-table-wrap">
        <table className="faq-table">
          <colgroup>
            <col className="faq-col-request" />
            <col className="faq-col-department" />
            <col className="faq-col-amount" />
            <col className="faq-col-budget" />
            <col className="faq-col-received" />
            <col className="faq-col-action" />
          </colgroup>
          <thead><tr>
            <th scope="col">Request</th>
            <th scope="col">Department / requester</th>
            <th scope="col" className="is-amount">Amount</th>
            <th scope="col">Budget check</th>
            <th scope="col">Received</th>
            <th scope="col" className="is-action">Action</th>
          </tr></thead>
          <tbody>
            {displayed.map((record) => {
              const total = requisitionLinesTotal(record);
              const budgetInfo = getBudgetInfo(record);
              const submitted = record.submitted_at || record.created_at;
              return <tr key={record.id}>
                <td>
                  <strong className="faq-request-title">{record.title || 'Purchase request'}</strong>
                  {record.is_emergency&&<Badge tone="warning">Emergency</Badge>}
                  <span className="faq-request-code">{requestCode(record.id)}</span>
                  <span className="faq-request-meta">{record.items.length} item{record.items.length === 1 ? '' : 's'} · {record.current_level_name || 'Finance review'}</span>
                </td>
                <td>
                  <strong className="faq-cell-primary">{record.department_name || 'Department not set'}</strong>{record.section_name && <span>{record.section_name}</span>}
                  <span className="faq-cell-secondary">Requested by {record.requester_name || 'Requester unavailable'}</span>
                  <WorkActivitySummary record={record}/>
                </td>
                <td className="is-amount">{total == null ? 'Price pending' : formatMoney(total)}</td>
                <td>
                  <span className={'faq-budget-status faq-budget-' + budgetInfo.key}>{budgetInfo.label}</span>
                  {budgetInfo.key === 'over' && <button type="button" className="faq-impact-link" onClick={() => setDetailId(record.id)}>Check impact</button>}
                </td>
                <td className="faq-received">{submitted ? formatDate(submitted) : '—'}</td>
                <td className="is-action"><button type="button" className="faq-review-button" onClick={() => setDetailId(record.id)} aria-label={'Review ' + requestCode(record.id)}>Review</button></td>
              </tr>;
            })}
            {!loading && !error && displayed.length === 0 && <tr><td colSpan={6} className="faq-empty">No Finance requests match these filters.</td></tr>}
            {loading && records.length === 0 && <tr><td colSpan={6} className="faq-empty">Loading Finance requests…</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="faq-table-footer">Showing {displayed.length ? '1–' + displayed.length : '0'} of {displayed.length} request{displayed.length === 1 ? '' : 's'}</p>
      <div className="faq-reminder">

        <span><strong>Budget availability</strong></span>
        <a href="/budget-availability">Open budget availability <span aria-hidden="true">→</span></a>
      </div>
    </section>
    {/* Budgets go to Finance before the CFO; this is where Finance reviews them. */}
    <BudgetSubmissions />
  </DashboardPageLayout>;
}
