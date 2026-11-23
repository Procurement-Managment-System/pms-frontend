import { useCurrentSessionUser } from '../access/CurrentSessionContext.ts';
import { csvCell } from '../api/reports/spreadsheetCells.ts';
import { useEffect, useMemo, useState } from 'react';
import {
  LuFileText,
  LuRefreshCw,
  LuTriangleAlert,
  LuUsersRound,
  LuCircleCheck,
  LuClock3,
  LuUndo2,
  LuCircleX,
  LuWallet,
  LuDownload,
  LuFilter,
} from 'react-icons/lu';
import { budgetsApi, type DepartmentBudgetSnapshot } from '../api/budgets/budgets.ts';
import { requisitionsApi, type RequisitionRecord } from '../api/requisitions/requisitions.ts';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import { ApprovalReviewDialog } from '../components/budget-holder/ApprovalReviewDialog.tsx';
import { ExceptionAuthorizationNotice } from '../components/Requests/ExceptionAuthorizationNotice.tsx';
import RequestDetailsPage from './RequestDetailsPage.tsx';
import { BudgetHolderApproveRequestPage } from './BudgetHolderApproveRequestPage.tsx';
import { BudgetHolderReturnRequestPage } from './BudgetHolderReturnRequestPage.tsx';
import { DelegationFormDialog } from '../components/shared/DelegationFormDialog.tsx';
import '../styles/budget-holder/approval-queue.css';
import { formatDate, formatDateTime, formatMoney, formatMoneyCompact } from '../lib/format/index.ts';
import { DataTable } from '../components/data/index.ts';
import { ApprovalRowActions } from '../components/approvals/ApprovalRowActions.tsx';
import { SearchInput, Textarea, SearchableSelect } from '../design-system/ui/index.ts';
import { requestBudgetStatus } from '../utils/requestBudgetStatus.ts';

type RequestFilter = 'All' | 'Approved' | 'Pending' | 'Returned' | 'Rejected';
type Decision = 'approve' | 'reject' | 'return';


function requestAmount(record: RequisitionRecord) {
  return record.items.reduce(
    (total, item) => total + Number(item.unit_price || 0) * Number(item.quantity || 0),
    0,
  );
}

function amountIsComplete(record: RequisitionRecord) {
  return (
    record.items.length > 0 &&
    record.items.every(
      (item) => item.unit_price !== null && item.unit_price !== undefined && item.unit_price !== '',
    )
  );
}

function requestReference(id: number) {
  return `REQ-${String(id).padStart(4, '0')}`;
}

function statusCounts(records: RequisitionRecord[]) {
  return {
    pending: records.filter((record) => record.status === 'SUBMITTED' && record.can_review).length,
    approved: records.filter((record) => record.status === 'APPROVED').length,
    returned: records.filter((record) => record.status === 'RETURNED_FOR_REVISION').length,
    rejected: records.filter((record) => record.status === 'REJECTED').length,
  };
}

// The plain detail endpoint used by the history tabs omits the budget and
// decision fields, so approval actions need the review endpoint's version.
function isReviewDetail(record: RequisitionRecord | undefined) {
  return Boolean(record && Array.isArray(record.available_actions));
}

function useBudgetSnapshot(revision: number, departmentId?: number) {
  const [budget, setBudget] = useState<DepartmentBudgetSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (departmentId == null) {
      setBudget(null);
      setError('');
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    setError('');
    void budgetsApi
      .getDepartmentBudget(controller.signal, undefined, false, departmentId)
      .then((snapshot) => {
        if (!controller.signal.aborted) setBudget(snapshot);
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) {
          setError(reason instanceof Error ? reason.message : 'Budget availability could not be loaded.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [departmentId, revision]);

  return { budget, budgetLoading: loading, budgetError: error };
}

export function BudgetApprovalPage({
  title = 'Approval',
  focusRequestId = null,
  openFirstPending = false,
  initialAction,
  onViewBudget = () => undefined,
  onBackToQueue,
  hideTitle = false,
}: {
  title?: string;
  /** Inside the Approval page's tabs the tab names the page, so the big title is left out. */
  hideTitle?: boolean;
  focusRequestId?: number | null;
  openFirstPending?: boolean;
  initialAction?: 'approve' | 'return';
  onViewBudget?: () => void;
  onBackToQueue?: () => void;
}) {
  const owner = useCurrentSessionUser()?.id;
  const approvalKey = owner ? `greenhill.budget-holder.approvals-completed.${owner}` : null;
  const [records, setRecords] = useState<RequisitionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const previewData = false;
  const [filter, setFilter] = useState<RequestFilter>('All');
  const [search, setSearch] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [reviewSort, setReviewSort] = useState<'newest' | 'oldest'>('newest');
  const [showReviewFilters, setShowReviewFilters] = useState(false);
  const [reviewPage, setReviewPage] = useState(1);
  const [oldestFirst, setOldestFirst] = useState(true);
  const [revision, setRevision] = useState(0);
  const [savingId, setSavingId] = useState<number | null>(null);
  const [noteForId, setNoteForId] = useState<number | null>(null);
  const [noteAction, setNoteAction] = useState<'reject' | 'return'>('return');
  const [expandedRequestId, setExpandedRequestId] = useState<number | null>(null);
  const [approvalDialogRecord, setApprovalDialogRecord] = useState<RequisitionRecord | null>(null);
  const [reviewPageId, setReviewPageId] = useState<number | null>(null);
  const [autoOpenDismissed, setAutoOpenDismissed] = useState(false);
  const [actionPage, setActionPage] = useState<{ type: 'approve' | 'return'; record: RequisitionRecord } | null>(null);
  const [initialActionOpened, setInitialActionOpened] = useState(false);
  const [reviewDetails, setReviewDetails] = useState<Record<number, RequisitionRecord>>({});
  const [budgetCheckFailures, setBudgetCheckFailures] = useState<Record<number, boolean>>({});
  const [loadingDetailsId, setLoadingDetailsId] = useState<number | null>(null);
  const [decisionNotes, setDecisionNotes] = useState<Record<number, string>>({});
  const [actionError, setActionError] = useState('');
  const [notice, setNotice] = useState('');
  const [delegationOpen, setDelegationOpen] = useState(false);
  const [pendingSelectedId, setPendingSelectedId] = useState<number | null>(focusRequestId);
  const [approvedSelectedId, setApprovedSelectedId] = useState<number | null>(null);
  const [returnedSelectedId, setReturnedSelectedId] = useState<number | null>(null);
  const [rejectedSelectedId, setRejectedSelectedId] = useState<number | null>(null);
  const [allSelectedId, setAllSelectedId] = useState<number | null>(focusRequestId);
  const actionRequestId = actionPage?.record.id;
  useEffect(() => {
    if (actionRequestId == null || (isReviewDetail(reviewDetails[actionRequestId]) && reviewDetails[actionRequestId].department_budget !== undefined)) return;
    const controller = new AbortController();
    void requisitionsApi.getReview(actionRequestId, controller.signal)
      .then((detail) => { if (!controller.signal.aborted) setReviewDetails((current) => ({ ...current, [actionRequestId]: detail })); })
      .catch(() => { if (!controller.signal.aborted) setActionError('Could not load request.'); });
    return () => controller.abort();
  }, [actionRequestId, reviewDetails]);
  const [sessionApproved, setSessionApproved] = useState(() => {
    try {
      window.sessionStorage.removeItem('greenhill.budget-holder.approvals-completed');
      const saved: unknown = approvalKey ? JSON.parse(window.sessionStorage.getItem(approvalKey) ?? '[]') : [];
      return Array.isArray(saved) ? saved.length : 0;
    } catch {
      return 0;
    }
  });
  const budgetDepartmentId = records.find((record) => record.status === 'SUBMITTED' && record.can_review)?.department ?? undefined;
  const { budget, budgetLoading, budgetError } = useBudgetSnapshot(revision, budgetDepartmentId);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    void requisitionsApi
      .listReview('', 100, controller.signal)
      .then((items) => {
        if (!controller.signal.aborted) {
          setRecords(items);
        }
      })
      .catch((reason: unknown) => {
        if (controller.signal.aborted) return;
        setError(reason instanceof Error ? reason.message : 'Procurement requests could not be loaded.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [revision]);

  useEffect(() => { setAutoOpenDismissed(false); }, [focusRequestId, openFirstPending]);

  useEffect(() => {
    if (autoOpenDismissed || focusRequestId == null || loading) return;
    setFilter('All');
    setExpandedRequestId(focusRequestId);
    setReviewPageId(focusRequestId);
    if (isReviewDetail(reviewDetails[focusRequestId])) return;

    const controller = new AbortController();
    setLoadingDetailsId(focusRequestId);
    void requisitionsApi.getReview(focusRequestId, controller.signal)
      .then((detail) => {
        if (!controller.signal.aborted) setReviewDetails((current) => ({ ...current, [focusRequestId]: detail }));
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) setActionError(reason instanceof Error ? reason.message : 'Request details could not be loaded.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingDetailsId((current) => current === focusRequestId ? null : current);
      });
    return () => controller.abort();
  }, [autoOpenDismissed, focusRequestId, loading, reviewDetails]);

  useEffect(() => {
    if (!autoOpenDismissed && openFirstPending && !loading && reviewPageId === null) {
      const firstPending = records.find((record) => record.status === 'SUBMITTED' && record.can_review);
      if (firstPending) setReviewPageId(firstPending.id);
    }
  }, [autoOpenDismissed, openFirstPending, loading, records, reviewPageId]);

  useEffect(() => {
    if (!initialAction || loading || actionPage !== null || initialActionOpened) return;
    setInitialActionOpened(true);
    const selectedRecord = focusRequestId == null
      ? records.find((record) => record.status === 'SUBMITTED' && record.can_review)
      : records.find((record) => record.id === focusRequestId);
    if (selectedRecord) setActionPage({ type: initialAction, record: selectedRecord });
  }, [actionPage, focusRequestId, initialAction, initialActionOpened, loading, records]);

  const counts = useMemo(() => statusCounts(records), [records]);
  const pending = useMemo(
    () => records.filter((record) => record.status === 'SUBMITTED' && record.can_review),
    [records],
  );
  const approved = useMemo(
    () => records.filter((record) => record.status === 'APPROVED'),
    [records],
  );
  const returned = useMemo(
    () => records.filter((record) => record.status === 'RETURNED_FOR_REVISION'),
    [records],
  );
  const rejected = useMemo(
    () => records.filter((record) => record.status === 'REJECTED'),
    [records],
  );
  const departments = useMemo(() => [...new Map(
    records.filter((record) => record.department != null && record.department_name)
      .map((record) => [String(record.department), record.department_name!] as const),
  ).entries()].map(([id, name]) => ({ id, name })), [records]);
  const pendingValueIsComplete = pending.every(amountIsComplete);
  const pendingValue = pending.reduce((total, record) => total + requestAmount(record), 0);
  const departmentShares = useMemo(() => {
    const amounts = new Map<string, number>();
    pending.forEach((record) => {
      const department = record.department_name || 'Other';
      amounts.set(department, (amounts.get(department) ?? 0) + requestAmount(record));
    });
    const total = [...amounts.values()].reduce((sum, value) => sum + value, 0);
    const colors = ['#e6d9a9', '#485c50', '#a77aaa', '#6b9e92'];
    return [...amounts.entries()].map(([name, amount], index) => ({
      name,
      amount,
      share: total > 0 ? (amount / total) * 100 : 0,
      color: colors[index % colors.length],
    }));
  }, [pending]);
  const approvedDepartmentShares = useMemo(() => {
    const amounts = new Map<string, number>();
    approved.forEach((record) => {
      const department = record.department_name || 'Other';
      amounts.set(department, (amounts.get(department) ?? 0) + requestAmount(record));
    });
    const total = [...amounts.values()].reduce((sum, value) => sum + value, 0);
    const colors = ['#6848f5', '#927cfb', '#c4b8ff', '#ddd6fe'];
    return [...amounts.entries()].map(([name, amount], index) => ({
      name,
      amount,
      share: total > 0 ? (amount / total) * 100 : 0,
      color: colors[index % colors.length],
    }));
  }, [approved]);
  const returnedDepartmentShares = useMemo(() => {
    const amounts = new Map<string, number>();
    returned.forEach((record) => {
      const department = record.department_name || 'Other';
      amounts.set(department, (amounts.get(department) ?? 0) + requestAmount(record));
    });
    const total = [...amounts.values()].reduce((sum, value) => sum + value, 0);
    const colors = ['#6848f5', '#927cfb', '#c4b8ff', '#ddd6fe'];
    return [...amounts.entries()].map(([name, amount], index) => ({
      name,
      amount,
      share: total > 0 ? (amount / total) * 100 : 0,
      color: colors[index % colors.length],
    }));
  }, [returned]);
  const rejectedDepartmentShares = useMemo(() => {
    const amounts = new Map<string, number>();
    rejected.forEach((record) => {
      const department = record.department_name || 'Other';
      amounts.set(department, (amounts.get(department) ?? 0) + requestAmount(record));
    });
    const total = [...amounts.values()].reduce((sum, value) => sum + value, 0);
    const colors = ['#6848f5', '#927cfb', '#c4b8ff', '#ddd6fe'];
    return [...amounts.entries()].map(([name, amount], index) => ({
      name,
      amount,
      share: total > 0 ? (amount / total) * 100 : 0,
      color: colors[index % colors.length],
    }));
  }, [rejected]);
  const allDepartmentShares = useMemo(() => {
    const amounts = new Map<string, number>();
    records.forEach((record) => {
      const department = record.department_name || 'Other';
      amounts.set(department, (amounts.get(department) ?? 0) + requestAmount(record));
    });
    const total = [...amounts.values()].reduce((sum, value) => sum + value, 0);
    const colors = ['#6848f5', '#927cfb', '#c4b8ff', '#ddd6fe'];
    return [...amounts.entries()].map(([name, amount], index) => ({
      name,
      amount,
      share: total > 0 ? (amount / total) * 100 : 0,
      color: colors[index % colors.length],
    }));
  }, [records]);

  const displayed = useMemo(() => {
    const base = filter === 'Pending' ? pending : filter === 'Approved' ? approved : filter === 'Returned' ? returned : filter === 'Rejected' ? rejected : records;
    const matches = base.filter((record) =>
      !departmentFilter || String(record.department ?? '') === departmentFilter,
    );
    return matches.sort((left, right) => {
      const leftDate = new Date(left.submitted_at || left.created_at).getTime();
      const rightDate = new Date(right.submitted_at || right.created_at).getTime();
      return oldestFirst ? leftDate - rightDate : rightDate - leftDate;
    });
  }, [approved, departmentFilter, filter, oldestFirst, pending, records, rejected, returned]);
  const reviewDisplayed = useMemo(() => {
    const base = filter === 'Pending' ? pending : filter === 'Approved' ? approved : filter === 'Returned' ? returned : filter === 'Rejected' ? rejected : records;
    const query = search.trim().toLocaleLowerCase();
    const matches = base.filter((record) => {
      const recordText = [
        requestReference(record.id), record.title, record.requester_name,
        record.department_name, record.status_display, record.cost_centre,
        ...record.items.map((item) => item.custom_name || item.catalogue_item_name || item.item_name),
      ].filter(Boolean).join(' ').toLocaleLowerCase();
      return (!departmentFilter || String(record.department ?? '') === departmentFilter) && (!query || recordText.includes(query));
    });
    return matches.sort((left, right) => {
      const leftDate = new Date(left.submitted_at || left.created_at).getTime();
      const rightDate = new Date(right.submitted_at || right.created_at).getTime();
      return reviewSort === 'oldest' ? leftDate - rightDate : rightDate - leftDate;
    });
  }, [approved, departmentFilter, filter, pending, records, rejected, returned, reviewSort, search]);
  const reviewPageSize = 5;
  const reviewPageCount = Math.max(1, Math.ceil(reviewDisplayed.length / reviewPageSize));
  const pagedReviewDisplayed = reviewDisplayed.slice((reviewPage - 1) * reviewPageSize, reviewPage * reviewPageSize);
  const visibleReviewIds = pagedReviewDisplayed.map((record) => record.id).join(',');
  useEffect(() => {
    if (title !== 'Review Requests' || loading || !visibleReviewIds) return;
    const controller = new AbortController();
    const ids = visibleReviewIds.split(',').map(Number);
    setBudgetCheckFailures({});
    setReviewDetails((current) => {
      const next = { ...current };
      ids.forEach((id) => { delete next[id]; });
      return next;
    });
    void Promise.all(ids.map(async (id) => {
      try {
        const detail = await requisitionsApi.getReview(id, controller.signal);
        if (!controller.signal.aborted) setReviewDetails((current) => ({ ...current, [id]: detail }));
      } catch {
        if (!controller.signal.aborted) setBudgetCheckFailures((current) => ({ ...current, [id]: true }));
      }
    }));
    return () => controller.abort();
  }, [title, loading, visibleReviewIds, revision]);
  useEffect(() => { setReviewPage(1); }, [filter, search, departmentFilter]);
  useEffect(() => {
    if (reviewPage > reviewPageCount) setReviewPage(reviewPageCount);
  }, [reviewPage, reviewPageCount]);
  const approvedValue = approved.reduce((total, record) => total + requestAmount(record), 0);
  const returnedValue = returned.reduce((total, record) => total + requestAmount(record), 0);
  const rejectedValue = rejected.reduce((total, record) => total + requestAmount(record), 0);
  const isReadOnlyStatus = filter !== 'Pending';
  const visibleDepartmentShares = filter === 'Approved' ? approvedDepartmentShares : filter === 'Returned' ? returnedDepartmentShares : filter === 'Rejected' ? rejectedDepartmentShares : filter === 'All' ? allDepartmentShares : departmentShares;
  const selectedReadOnlyId = filter === 'Approved' ? approvedSelectedId : filter === 'Returned' ? returnedSelectedId : filter === 'Rejected' ? rejectedSelectedId : allSelectedId;
  const selectedReadOnlyRecord = displayed.find((record) => record.id === selectedReadOnlyId) ?? null;
  const allValue = records.reduce((total, record) => total + requestAmount(record), 0);

  useEffect(() => {
    if (filter !== 'Pending' || !displayed.length) return;
    const selected = displayed.find((record) => record.id === pendingSelectedId) ?? displayed[0];
    if (selected.id !== pendingSelectedId) setPendingSelectedId(selected.id);
    if (isReviewDetail(reviewDetails[selected.id])) return;
    const controller = new AbortController();
    setLoadingDetailsId(selected.id);
    void requisitionsApi.getReview(selected.id, controller.signal)
      .then((detail) => { if (!controller.signal.aborted) setReviewDetails((current) => ({ ...current, [selected.id]: detail })); })
      .catch((reason: unknown) => { if (!controller.signal.aborted) setActionError(reason instanceof Error ? reason.message : 'Request details could not be loaded.'); })
      .finally(() => { if (!controller.signal.aborted) setLoadingDetailsId((current) => current === selected.id ? null : current); });
    return () => controller.abort();
  }, [displayed, filter, pendingSelectedId, reviewDetails]);

  useEffect(() => {
    if (filter !== 'Approved' || !displayed.length) return;
    const selected = displayed.find((record) => record.id === approvedSelectedId) ?? displayed[0];
    if (selected.id !== approvedSelectedId) setApprovedSelectedId(selected.id);
    if (reviewDetails[selected.id]) return;
    const controller = new AbortController();
    setLoadingDetailsId(selected.id);
    void requisitionsApi.getVisible(selected.id, controller.signal)
      .then((detail) => { if (!controller.signal.aborted) setReviewDetails((current) => ({ ...current, [selected.id]: detail })); })
      .catch((reason: unknown) => { if (!controller.signal.aborted) setActionError(reason instanceof Error ? reason.message : 'Approved request details could not be loaded.'); })
      .finally(() => { if (!controller.signal.aborted) setLoadingDetailsId((current) => current === selected.id ? null : current); });
    return () => controller.abort();
  }, [approvedSelectedId, displayed, filter, reviewDetails]);

  useEffect(() => {
    if (filter !== 'Rejected' || !displayed.length) return;
    const selected = displayed.find((record) => record.id === rejectedSelectedId) ?? displayed[0];
    if (selected.id !== rejectedSelectedId) setRejectedSelectedId(selected.id);
    if (reviewDetails[selected.id]) return;
    const controller = new AbortController();
    setLoadingDetailsId(selected.id);
    void requisitionsApi.getVisible(selected.id, controller.signal)
      .then((detail) => { if (!controller.signal.aborted) setReviewDetails((current) => ({ ...current, [selected.id]: detail })); })
      .catch((reason: unknown) => { if (!controller.signal.aborted) setActionError(reason instanceof Error ? reason.message : 'Rejected request details could not be loaded.'); })
      .finally(() => { if (!controller.signal.aborted) setLoadingDetailsId((current) => current === selected.id ? null : current); });
    return () => controller.abort();
  }, [displayed, filter, rejectedSelectedId, reviewDetails]);

  useEffect(() => {
    if (filter !== 'Returned' || !displayed.length) return;
    const selected = displayed.find((record) => record.id === returnedSelectedId) ?? displayed[0];
    if (selected.id !== returnedSelectedId) setReturnedSelectedId(selected.id);
    if (reviewDetails[selected.id]) return;
    const controller = new AbortController();
    setLoadingDetailsId(selected.id);
    void requisitionsApi.getVisible(selected.id, controller.signal)
      .then((detail) => { if (!controller.signal.aborted) setReviewDetails((current) => ({ ...current, [selected.id]: detail })); })
      .catch((reason: unknown) => { if (!controller.signal.aborted) setActionError(reason instanceof Error ? reason.message : 'Returned request details could not be loaded.'); })
      .finally(() => { if (!controller.signal.aborted) setLoadingDetailsId((current) => current === selected.id ? null : current); });
    return () => controller.abort();
  }, [displayed, filter, returnedSelectedId, reviewDetails]);

  useEffect(() => {
    if (filter !== 'All' || !displayed.length) return;
    const selected = displayed.find((record) => record.id === allSelectedId) ?? displayed[0];
    if (selected.id !== allSelectedId) setAllSelectedId(selected.id);
    if (reviewDetails[selected.id]) return;
    const controller = new AbortController();
    setLoadingDetailsId(selected.id);
    void requisitionsApi.getVisible(selected.id, controller.signal)
      .then((detail) => { if (!controller.signal.aborted) setReviewDetails((current) => ({ ...current, [selected.id]: detail })); })
      .catch((reason: unknown) => { if (!controller.signal.aborted) setActionError(reason instanceof Error ? reason.message : 'Request details could not be loaded.'); })
      .finally(() => { if (!controller.signal.aborted) setLoadingDetailsId((current) => current === selected.id ? null : current); });
    return () => controller.abort();
  }, [allSelectedId, displayed, filter, reviewDetails]);

  const inProgressCount = records.filter(
    (record) => record.status === 'SUBMITTED' && !record.can_review,
  ).length;
  const completeCount = counts.approved + counts.rejected;
  const statusTotal = counts.pending + inProgressCount + completeCount;
  const pendingShare = statusTotal ? (counts.pending / statusTotal) * 100 : 0;
  const inProgressShare = statusTotal ? (inProgressCount / statusTotal) * 100 : 0;
  const completionShare = statusTotal ? (completeCount / statusTotal) * 100 : 0;
  const sessionRemaining = counts.pending;
  const sessionTotal = sessionApproved + sessionRemaining;
  const sessionPercent = sessionTotal ? Math.round((sessionApproved / sessionTotal) * 100) : 0;
  const sessionTicks = Array.from({ length: 17 }, (_, index) => {
    const angle = ((-160 + index * (140 / 16)) * Math.PI) / 180;
    const innerRadius = 38;
    const outerRadius = 47;
    return {
      x1: 50 + innerRadius * Math.cos(angle),
      y1: 56 + innerRadius * Math.sin(angle),
      x2: 50 + outerRadius * Math.cos(angle),
      y2: 56 + outerRadius * Math.sin(angle),
      complete: index < Math.round((sessionPercent / 100) * 17),
    };
  });

  if (reviewPageId !== null && actionPage === null) {
    const reviewRecord = records.find((record) => record.id === reviewPageId);
    const canReviewSelected = reviewRecord?.status === 'SUBMITTED' && reviewRecord.can_review === true;
    return <DashboardPageLayout eyebrow="Budget Holder / Approval / Review" title="Review request" description="Review request details, workflow, budget impact, items and supporting documents." className="budget-approval-page">
      <RequestDetailsPage
        requestId={String(reviewPageId)}
        onBack={() => { setAutoOpenDismissed(true); setReviewPageId(null); setRevision((value) => value + 1); }}
        onEditReturned={() => undefined}
        canReview={canReviewSelected}
        canReturn={canReviewSelected}
        sharedRequestAccess
        reviewMode={canReviewSelected}
        showApprovalHistory
        withoutAuth={false}
        approvalReviewDesign
      />
    </DashboardPageLayout>;
  }

  if (actionPage !== null) {
    const actionRecord = reviewDetails[actionPage.record.id] ?? actionPage.record;
    const handleContinue = async (decision: Decision, reason: string) => {
      const saved = await decide(actionRecord, decision, reason);
      if (saved) {
        setActionPage(null);
        setReviewPageId(null);
        if (initialAction) onBackToQueue?.();
      }
      return saved;
    };
    const onBack = () => {
      setActionError('');
      setActionPage(null);
      setReviewPageId(null);
      if (initialAction) onBackToQueue?.();
    };
    if (!isReviewDetail(actionRecord) || actionRecord.department_budget === undefined) return <DashboardPageLayout eyebrow="Budget Holder / Requests" title="Review request" description={actionRecord.title}>
      {actionError ? <p role="alert">{actionError}</p> : <p role="status">Loading…</p>}
      <button type="button" onClick={onBack}>Back to queue</button>
    </DashboardPageLayout>;
    return actionPage.type === 'approve' ? (
      <BudgetHolderApproveRequestPage
        record={actionRecord}
        error={actionError}
        onViewBudget={onViewBudget}
        onBack={onBack}
        onContinue={handleContinue}
        onRequestException={async (reason) => {
          setActionError('');
          try {
            const updated = await requisitionsApi.requestBudgetException(actionRecord.id, reason);
            setReviewDetails((current) => ({ ...current, [updated.id]: { ...actionRecord, ...updated, can_approve: false } }));
            setNotice('Sent for exception review.');
            setActionPage(null);
            setReviewPageId(null);
            setRevision((value) => value + 1);
            if (initialAction) onBackToQueue?.();
          } catch (error) { setActionError(error instanceof Error ? error.message : 'Could not send for review.'); }
        }}
      />
    ) : (
      <BudgetHolderReturnRequestPage
        record={actionRecord}
        error={actionError}
        onViewBudget={onViewBudget}
        onBack={onBack}
        onContinue={handleContinue}
      />
    );
  }

  if (title === 'Review Requests') {
    const reviewTabs: { key: RequestFilter; count: number }[] = [
      { key: 'All', count: records.length },
      { key: 'Pending', count: counts.pending },
      { key: 'Approved', count: counts.approved },
      { key: 'Rejected', count: counts.rejected },
      { key: 'Returned', count: counts.returned },
    ];
    const exportReviewRequests = () => {
      const rows = reviewDisplayed.map((record) => {
        const status = record.status === 'SUBMITTED'
          ? record.can_review ? 'Pending' : 'In progress'
          : record.status === 'APPROVED' ? 'Approved'
            : record.status === 'REJECTED' ? 'Rejected'
              : record.status === 'RETURNED_FOR_REVISION' ? 'Returned'
                : record.status_display || record.status;
        const budgetStatus = !reviewDetails[record.id] && !budgetCheckFailures[record.id] && !pagedReviewDisplayed.some((row) => row.id === record.id)
          ? 'Not loaded' : requestBudgetStatus(reviewDetails[record.id], budgetCheckFailures[record.id]).label;
        return [
          requestReference(record.id), record.title || 'Purchase request', record.department_name || '',
          record.requester_name || '', amountIsComplete(record) ? formatMoney(requestAmount(record)) : 'Price pending',
          budgetStatus, status, formatDate(record.submitted_at || record.created_at),
        ];
      });
      const csv = [['Request No.', 'Description', 'Department', 'Requested by', 'Value (UGX)', 'Budget status', 'Status', 'Submitted'], ...rows]
        .map((row) => row.map(csvCell).join(','))
        .join('\r\n');
      const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'request-review.csv';
      link.click();
      URL.revokeObjectURL(url);
    };
    const compactPendingValue = pendingValueIsComplete
      ? formatMoneyCompact(pendingValue)
      : 'Price pending';

    return (
      <DashboardPageLayout
        eyebrow=""
        title="Request Review"
        description="Review requisitions awaiting your approval and check budget impact before you decide."
        className="budget-approval-page review-requests-page"
        controls={
          <>
            <button type="button" className="approval-queue-utility-button inline-flex h-9 items-center gap-2" onClick={exportReviewRequests} disabled={loading}>
              <LuDownload size={14} aria-hidden="true" /> Export
            </button>
            <button type="button" className="approval-queue-utility-button inline-flex h-9 items-center gap-2" disabled={loading || budgetLoading} onClick={() => setRevision((value) => value + 1)}>
              <LuRefreshCw size={13} aria-hidden="true" /> Refresh
            </button>
          </>
        }
      >
        {(error || actionError) && <div role="alert" className="rounded-md border border-danger-border bg-danger-bg px-3 py-2 text-xs text-danger-text">{error || actionError}</div>}
        <section className="review-summary-grid" aria-label="Request summary">
          <article className="review-summary-card review-summary-approved">
            <span className="review-summary-icon"><LuCircleCheck size={19} aria-hidden="true" /></span>
            <div><span>Approved</span><strong>{counts.approved}</strong><small>Released to procurement</small></div>
          </article>
          <article className="review-summary-card review-summary-pending">
            <span className="review-summary-icon"><LuClock3 size={19} aria-hidden="true" /></span>
            <div><span>Pending</span><strong>{counts.pending}</strong><small>Need your approval</small></div>
          </article>
          <article className="review-summary-card review-summary-returned">
            <span className="review-summary-icon"><LuUndo2 size={19} aria-hidden="true" /></span>
            <div><span>Returned</span><strong>{counts.returned}</strong><small>Awaiting resubmission</small></div>
          </article>
          <article className="review-summary-card review-summary-rejected">
            <span className="review-summary-icon"><LuCircleX size={19} aria-hidden="true" /></span>
            <div><span>Rejected</span><strong>{counts.rejected}</strong><small>Reason recorded</small></div>
          </article>
          <article className="review-summary-card review-summary-value">
            <span className="review-summary-icon"><LuWallet size={19} aria-hidden="true" /></span>
            <div><span>Value awaiting approval</span><strong>{compactPendingValue}</strong><small>{pendingValueIsComplete ? 'Across pending requests' : 'Some request prices are missing'}</small></div>
          </article>
        </section>

        <div className="review-status-tabs" role="tablist" aria-label="Request status">
          {reviewTabs.map(({ key, count }) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={filter === key}
              onClick={() => {
                setFilter(key);
                if (key === 'Pending') setPendingSelectedId(pending[0]?.id ?? null);
                if (key === 'Approved') setApprovedSelectedId(approved[0]?.id ?? null);
                if (key === 'Rejected') setRejectedSelectedId(rejected[0]?.id ?? null);
                if (key === 'All') setAllSelectedId(records[0]?.id ?? null);
              }}
              className={`review-status-tab ${filter === key ? 'is-active' : ''}`}
            >
              {key} ({count})
            </button>
          ))}
        </div>

        <div className="review-filter-row">
          <div className="min-w-0"><SearchInput value={search} onValueChange={setSearch} placeholder="Search requests…" aria-label="Search requests" /></div>
          <label className="review-select-field">
            <span className="sr-only">Filter by department</span>
            <SearchableSelect value={departmentFilter} onChange={(event) => setDepartmentFilter(event.target.value)}>
              <option value="">All Departments</option>
              {departments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}
            </SearchableSelect>
          </label>
          <label className="review-select-field">
            <span className="sr-only">Filter by status</span>
            <SearchableSelect value={filter} onChange={(event) => setFilter(event.target.value as RequestFilter)}>
              {reviewTabs.map(({ key }) => <option key={key} value={key}>{key === 'All' ? 'All statuses' : key}</option>)}
            </SearchableSelect>
          </label>
          <button type="button" className={`review-filter-toggle ${showReviewFilters ? 'is-active' : ''}`} aria-label="Toggle additional filters" aria-expanded={showReviewFilters} onClick={() => setShowReviewFilters((value) => !value)}>
            <LuFilter size={16} aria-hidden="true" />
          </button>
        </div>
        {showReviewFilters && <div className="review-extra-filters"><label>Submitted date<SearchableSelect value={reviewSort} onChange={(event) => setReviewSort(event.target.value as 'newest' | 'oldest')}><option value="newest">Newest first</option><option value="oldest">Oldest first</option></SearchableSelect></label></div>}

        <section className="review-table-card" aria-label={`${filter} requests`}>
          <div className="review-table-scroll">
            <table className="review-requests-table">
              <thead>
                <tr><th>Request No.</th><th>Description</th><th>Department</th><th>Requested by</th><th>Value (UGX)</th><th>Budget status</th><th>Status</th><th>Submitted</th></tr>
              </thead>
              <tbody>
                {loading ? <tr><td colSpan={8} className="review-empty-cell" role="status">Loading requests…</td></tr> : pagedReviewDisplayed.length ? pagedReviewDisplayed.map((record) => {
                    const statusLabel = record.status === 'SUBMITTED'
                      ? record.can_review ? 'Pending' : 'In progress'
                      : record.status === 'APPROVED' ? 'Approved'
                        : record.status === 'REJECTED' ? 'Rejected'
                          : record.status === 'RETURNED_FOR_REVISION' ? 'Returned'
                            : record.status_display || record.status;
                    const statusClass = statusLabel === 'Approved' ? 'is-approved' : statusLabel === 'Rejected' ? 'is-rejected' : statusLabel === 'Returned' ? 'is-returned' : statusLabel === 'Pending' ? 'is-pending' : 'is-progress';
                    const budgetStatus = requestBudgetStatus(reviewDetails[record.id], budgetCheckFailures[record.id]);
                    const budgetClass = budgetStatus.kind === 'available' ? 'is-within-budget' : budgetStatus.kind === 'insufficient' ? 'is-over-budget' : 'is-budget-unknown';
                    const submitted = new Date(record.submitted_at || record.created_at);
                    const itemDescription = record.title || record.items.map((item) => item.custom_name || item.catalogue_item_name || item.item_name).filter(Boolean).join(', ') || 'Purchase request';
                    return (
                      <tr key={record.id}>
                        <td><button type="button" className="review-request-link" onClick={() => openApprovalDialog(reviewDetails[record.id] ?? record)}>{requestReference(record.id)}</button></td>
                        <td><span className="review-description">{itemDescription}</span>{record.required_date && <small className="review-due-date">Due {new Date(`${record.required_date}T00:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</small>}</td>
                        <td>{record.department_name || '—'}</td>
                        <td>{record.requester_name || '—'}</td>
                        <td className="review-value-cell">{amountIsComplete(record) ? formatMoney(requestAmount(record)).replace('UGX', '').trim() : 'Price pending'}</td>
                        <td><span className={`review-status-badge ${budgetClass}`}>{budgetStatus.label}</span><small className="block mt-1">{budgetStatus.reason}</small></td>
                        <td><span className={`review-status-badge ${statusClass}`}>{statusLabel}</span></td>
                        <td>{formatDate(submitted)}</td>
                      </tr>
                    );
                  }) : <tr><td colSpan={8} className="review-empty-cell">No {filter.toLocaleLowerCase()} requests match these filters.</td></tr>}
              </tbody>
            </table>
          </div>
          <footer className="review-table-footer">
            <span>Showing {reviewDisplayed.length ? (reviewPage - 1) * reviewPageSize + 1 : 0}–{Math.min(reviewPage * reviewPageSize, reviewDisplayed.length)} of {reviewDisplayed.length}</span>
            <div>
              <button type="button" disabled={reviewPage <= 1} onClick={() => setReviewPage((page) => Math.max(1, page - 1))}>‹ Previous</button>
              <span>Page {reviewPage} of {reviewPageCount}</span>
              <button type="button" disabled={reviewPage >= reviewPageCount} onClick={() => setReviewPage((page) => Math.min(reviewPageCount, page + 1))}>Next ›</button>
            </div>
          </footer>
        </section>
        {approvalDialogRecord && <ApprovalReviewDialog
          key={approvalDialogRecord.id}
          record={reviewDetails[approvalDialogRecord.id] ?? approvalDialogRecord}
          loading={loadingDetailsId === approvalDialogRecord.id && !isReviewDetail(reviewDetails[approvalDialogRecord.id])}
          canReview={(reviewDetails[approvalDialogRecord.id] ?? approvalDialogRecord).status === 'SUBMITTED' && (reviewDetails[approvalDialogRecord.id] ?? approvalDialogRecord).can_review === true}
          canApprove={canApprove(reviewDetails[approvalDialogRecord.id] ?? approvalDialogRecord)}
          saving={savingId === approvalDialogRecord.id}
          error={actionError}
          onClose={() => { setApprovalDialogRecord(null); setActionError(''); }}
          onApprove={approveFromDialog}
          onReject={rejectFromDialog}
        />}
      </DashboardPageLayout>
    );
  }

  function budgetAfter(record: RequisitionRecord) {
    const requestBudget = record.department_budget;
    if (!requestBudget?.has_budget || requestBudget.available_after_request == null) return null;
    const availableAfter = Number(requestBudget.available_after_request);
    return Number.isFinite(availableAfter) ? availableAfter : null;
  }

  function canApprove(record: RequisitionRecord) {
    const after = budgetAfter(record);
    return Boolean(
      !previewData &&
        record.status === 'SUBMITTED' &&
        record.can_review &&
        amountIsComplete(record) &&
        record.department_budget?.exceeds_available !== true &&
        !budgetLoading &&
        !budgetError &&
        after !== null &&
        after >= 0,
    );
  }

  async function toggleRequestDetails(record: RequisitionRecord) {
    if (expandedRequestId === record.id) {
      setExpandedRequestId(null);
      return;
    }
    setExpandedRequestId(record.id);
    setActionError('');
    if (isReviewDetail(reviewDetails[record.id])) return;
    setLoadingDetailsId(record.id);
    try {
      const detail = await requisitionsApi.getReview(record.id);
      setReviewDetails((current) => ({ ...current, [record.id]: detail }));
    } catch (reason: unknown) {
      setActionError(reason instanceof Error ? reason.message : 'Request details could not be loaded.');
    } finally {
      setLoadingDetailsId(null);
    }
  }

  function openApprovalDialog(record: RequisitionRecord) {
    setActionError('');
    setApprovalDialogRecord(record);
    if (isReviewDetail(reviewDetails[record.id]) || loadingDetailsId === record.id) return;
    setLoadingDetailsId(record.id);
    void requisitionsApi.getReview(record.id)
      .then((detail) => setReviewDetails((current) => ({ ...current, [record.id]: detail })))
      .catch((reason: unknown) => setActionError(reason instanceof Error ? reason.message : 'Request details could not be loaded.'))
      .finally(() => setLoadingDetailsId((current) => current === record.id ? null : current));
  }

  async function approveFromDialog(comment: string) {
    if (!approvalDialogRecord) return false;
    const detail = reviewDetails[approvalDialogRecord.id] ?? approvalDialogRecord;
    const saved = await decide(detail, 'approve', comment);
    if (saved) setApprovalDialogRecord(null);
    return saved;
  }

  async function rejectFromDialog(reason: string) {
    if (!approvalDialogRecord) return false;
    const detail = reviewDetails[approvalDialogRecord.id] ?? approvalDialogRecord;
    const saved = await decide(detail, 'reject', reason);
    if (saved) setApprovalDialogRecord(null);
    return saved;
  }

  async function decide(record: RequisitionRecord, decision: Decision, providedReason?: string): Promise<boolean> {
    const reason = (providedReason ?? decisionNotes[record.id] ?? '').trim();
    if ((decision === 'reject' || decision === 'return') && !reason) {
      setNoteForId(record.id);
      setActionError('Add a reason before returning or rejecting this request.');
      return false;
    }
    if (previewData) return false;
    if (decision === 'approve' && !canApprove(record)) {
      const availableAfter = budgetAfter(record);
      setActionError(
        budgetError ||
          (budgetLoading
            ? 'The department budget check is still loading.'
            : !record.department_budget?.has_budget || availableAfter == null
              ? 'A live department budget balance is required before approval.'
              : !amountIsComplete(record)
                ? 'Complete request pricing before approval.'
                : availableAfter < 0
                  ? 'This request exceeds the available department budget.'
                  : 'This request is not currently available for approval.'),
      );
      return false;
    }
    setSavingId(record.id);
    setActionError('');
    setNotice('');
    try {
      const updated =
        decision === 'approve'
          ? await requisitionsApi.approve(record.id, false, reason)
          : decision === 'reject'
            ? await requisitionsApi.reject(record.id, reason)
            : await requisitionsApi.returnForRevision(record.id, reason);
      setRecords((current) => current.map((item) => item.id === updated.id ? updated : item));
      if (decision === 'approve') {
        setSessionApproved((count) => count + 1);
        if (approvalKey) {
          try {
            const saved: unknown = JSON.parse(window.sessionStorage.getItem(approvalKey) ?? '[]');
            const completed = Array.isArray(saved) ? saved : [];
            if (!completed.includes(updated.id)) {
              window.sessionStorage.setItem(approvalKey, JSON.stringify([...completed, updated.id]));
            }
          } catch {
            // The server decision remains the source of truth.
          }
        }
      }
      setDecisionNotes((current) => ({ ...current, [record.id]: '' }));
      setNoteForId(null);
      setNoteAction('return');
      setNotice(
        decision === 'approve'
          ? `${requestReference(record.id)} approved and sent to the next workflow stage.`
          : decision === 'reject'
            ? `${requestReference(record.id)} rejected. The requester has been notified with the reason.`
            : `${requestReference(record.id)} returned to the requester for changes.`,
      );
      setActionError('');
      window.dispatchEvent(
        new CustomEvent('greenhill:records-changed', { detail: { path: '/api/requisitions/' } }),
      );
      setRevision((value) => value + 1);
      return true;
    } catch (reason: unknown) {
      setActionError(reason instanceof Error ? reason.message : 'The decision could not be saved.');
      return false;
    } finally {
      setSavingId(null);
    }
  }

  const tabs: { key: RequestFilter; count: number }[] = [
    { key: 'All', count: records.length },
    { key: 'Pending', count: counts.pending },
    { key: 'Approved', count: counts.approved },
    { key: 'Rejected', count: counts.rejected },
    { key: 'Returned', count: counts.returned },
  ];

  return (
    <DashboardPageLayout
      eyebrow={title === 'Review Requests' ? 'Budget Holder / Review Requests' : 'Budget Holder / Approval'}
      title={title}
      description=""
      hideTitle={hideTitle}
      className="budget-approval-page"
      controls={
        <>
          <button type="button" className="primary-button inline-flex h-9 items-center gap-2" onClick={() => setDelegationOpen(true)}>
            <LuUsersRound size={14} aria-hidden="true" /> Delegate
          </button>
          <button type="button" className="approval-queue-utility-button inline-flex h-9 items-center gap-2" disabled={loading || budgetLoading} onClick={() => setRevision((value) => value + 1)}>
            <LuRefreshCw size={13} aria-hidden="true" /> Refresh
          </button>
        </>
      }
    >
      {(error || actionError) && (
        <div role="alert" className="rounded-md border border-danger-border bg-danger-bg px-3 py-2 text-xs text-danger-text">
          {error || actionError}
        </div>
      )}
      {previewData && (
        <div role="status" className="rounded-md border border-blue-200 dark:border-sky-800 bg-blue-50 dark:bg-sky-950/40 px-3 py-2 text-xs text-blue-900 dark:text-sky-200">
          Preview sample requests are shown. Live decisions require connected request and budget data.
        </div>
      )}
      {notice && <div role="status" className="rounded-md border border-success-border bg-success-bg px-3 py-2 text-xs text-success-text">{notice}</div>}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Approval status">
          {tabs.map(({ key, count }) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={filter === key}
              className={`rounded-md border px-3 py-1.5 text-xs ${filter === key ? 'border-brand-500 bg-brand-500 font-bold text-white' : 'border-line bg-panel font-semibold text-content hover:bg-surface'}`}
              onClick={() => {
                setFilter(key);
                if (key === 'Approved') setApprovedSelectedId(approved[0]?.id ?? null);
                if (key === 'Pending') setPendingSelectedId(pending[0]?.id ?? null);
                if (key === 'Returned') setReturnedSelectedId(returned[0]?.id ?? null);
                if (key === 'Rejected') setRejectedSelectedId(rejected[0]?.id ?? null);
                if (key === 'All') setAllSelectedId(records[0]?.id ?? null);
              }}
            >
              {key} ({count})
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className="inline-flex items-center gap-2 rounded-md border border-line bg-panel px-3 py-1.5 text-xs font-semibold text-content hover:bg-surface"
            onClick={() => setOldestFirst((value) => !value)}
          >
            Review {oldestFirst ? 'oldest' : 'newest'} first
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 xl:grid-cols-[minmax(230px,0.8fr)_minmax(280px,1.1fr)_minmax(230px,0.9fr)]">
        <section className="budget-approval-summary-card rounded-xl border border-line bg-panel p-4">
          <h2 className="mb-3 text-xs font-semibold">Request status</h2>
          <div className="flex items-center justify-center gap-4">
            <div
              className="budget-approval-donut grid size-24 shrink-0 place-items-center rounded-full"
              style={{
                background: `conic-gradient(#9a72dd 0 ${pendingShare}%, #eb8e6b ${pendingShare}% ${pendingShare + inProgressShare}%, #b8becb ${pendingShare + inProgressShare}% 100%)`,
              }}
              role="img"
              aria-label={`${Math.round(completionShare)}% complete`}
            >
              <span className="grid size-[58px] place-items-center rounded-full bg-panel text-base font-bold">
                {Math.round(completionShare)}%
              </span>
            </div>
            <ul className="m-0 grid list-none gap-2 p-0 text-xs">
              <li className="flex items-center justify-between gap-4"><span><i className="mr-2 inline-block size-2 rounded-full bg-violet-400" />Pending</span><strong>{counts.pending}</strong></li>
              <li className="flex items-center justify-between gap-4"><span><i className="mr-2 inline-block size-2 rounded-full bg-orange-400" />In progress</span><strong>{inProgressCount}</strong></li>
              <li className="flex items-center justify-between gap-4"><span><i className="mr-2 inline-block size-2 rounded-full bg-slate-400" />Complete</span><strong>{completeCount}</strong></li>
            </ul>
          </div>
        </section>

        <section className="budget-approval-summary-card rounded-xl border border-line bg-panel p-4">
          <h2 className="mb-2 text-xs font-semibold">{filter === 'All' ? 'Total value' : isReadOnlyStatus ? `${filter} value` : 'Pending value'}</h2>
          <p className="m-0 text-xl font-bold">{filter === 'Approved' ? formatMoney(approvedValue) : filter === 'Returned' ? formatMoney(returnedValue) : filter === 'Rejected' ? formatMoney(rejectedValue) : filter === 'All' ? formatMoney(allValue) : pendingValueIsComplete ? formatMoney(pendingValue) : 'Pending pricing'}</p>
          <div className="mt-4 flex h-2 overflow-hidden rounded-full bg-surface" aria-label={`${isReadOnlyStatus ? filter : 'Pending'} value by department`}>
            {visibleDepartmentShares.map((department) => (
              <span key={department.name} style={{ width: `${department.share}%`, backgroundColor: department.color }} title={`${department.name}: ${formatMoney(department.amount)}`} />
            ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[10px] text-muted">
            {visibleDepartmentShares.slice(0, 3).map((department) => (
              <span key={department.name}><i className="mr-1.5 inline-block size-2 rounded-full" style={{ backgroundColor: department.color }} />{department.name} {Math.round(department.share)}%</span>
            ))}
            {!visibleDepartmentShares.length && <span>Department values appear when requests are available.</span>}
          </div>
          <p className="mb-0 mt-2 text-[10px] text-muted">{filter === 'Approved' ? `${approved.length} approved requests` : filter === 'Returned' ? `${returned.length} returned requests` : filter === 'Rejected' ? `${rejected.length} rejected requests` : filter === 'All' ? `${records.length} requests across ${allDepartmentShares.length} departments` : `${counts.pending} pending requests across ${departmentShares.length} departments`}</p>
        </section>

        <section className="budget-approval-summary-card rounded-xl border border-line bg-panel p-4">
          <h2 className="mb-2 text-xs font-semibold">This session</h2>
          <div className="mt-1 grid min-h-[116px] grid-rows-[auto_1fr_auto]">
            <div className="flex justify-between text-[10px] text-muted">
              <span>Approved</span>
              <span>Remaining</span>
            </div>
            <svg
              className="mx-auto block h-[92px] w-full max-w-[190px] overflow-visible"
              viewBox="0 0 100 74"
              role="img"
              aria-label={`${sessionPercent}% resolved; ${sessionApproved} approved of ${sessionTotal} assigned`}
            >
              {sessionTicks.map((tick, index) => (
                <line
                  key={index}
                  x1={tick.x1}
                  y1={tick.y1}
                  x2={tick.x2}
                  y2={tick.y2}
                  stroke={tick.complete ? '#526b57' : 'var(--line)'}
                  strokeLinecap="round"
                  strokeWidth="6"
                />
              ))}
              <text x="50" y="53" fill="var(--content)" fontSize="10" fontWeight="700" textAnchor="middle">
                {sessionPercent}%
              </text>
              <text x="50" y="61" fill="var(--muted)" fontSize="5.5" textAnchor="middle">
                resolved
              </text>
            </svg>
            <div className="flex justify-between px-[18%] text-[9px] text-muted">
              <span>{sessionApproved}</span>
              <span>{sessionTotal}</span>
            </div>
          </div>
        </section>
      </div>

      {(budgetError || (budget && budget.allocation === null)) && (
        <div className="budget-approval-warning flex items-start gap-2 rounded-md border px-3 py-2 text-xs" role="status">
          <LuTriangleAlert className="mt-0.5 shrink-0" size={14} aria-hidden="true" />
          <span>{budgetError || budget?.allocationUnavailableReason || 'A live budget balance is needed before a request can be approved.'}</span>
        </div>
      )}

      {isReadOnlyStatus ? (
        loading ? <p className="py-10 text-center text-sm text-muted" role="status">Loading {filter.toLocaleLowerCase()} requests…</p> : displayed.length ? (
          <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1.65fr)_minmax(270px,1fr)]">
            <section className="overflow-hidden rounded-xl border border-line bg-panel" aria-label={`${filter} requests`}>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[650px] border-collapse text-left text-[10px]">
                  <thead className="text-[9px] font-semibold uppercase tracking-wide text-muted"><tr><th className="px-3 py-2">Request</th><th className="px-3 py-2">Department</th><th className="px-3 py-2">Cost centre</th><th className="px-3 py-2">Amount</th><th className="px-3 py-2">{filter === 'All' ? 'Status' : filter}</th><th className="px-3 py-2">{filter === 'All' ? 'Updated' : 'Decided on'}</th></tr></thead>
                  <tbody>{displayed.map((record) => {
                    const latest = [...(record.reviews ?? [])].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())[0];
                    const active = selectedReadOnlyId === record.id;
                    const statusLabel = filter === 'All' ? (record.status === 'APPROVED' ? 'Approved' : record.status === 'REJECTED' ? 'Rejected' : record.status === 'RETURNED_FOR_REVISION' ? 'Returned' : record.status === 'SUBMITTED' ? 'Pending' : record.status_display || 'Pending') : filter;
                    const statusColor = statusLabel === 'Approved' ? 'bg-success-bg text-success-text' : statusLabel === 'Rejected' ? 'bg-danger-bg text-danger-text' : statusLabel === 'Returned' ? 'bg-brand-50 dark:bg-brand-900/40 text-brand-700 dark:text-brand-200' : 'bg-warning-bg text-warning-text';
                    const selectRecord = () => filter === 'Approved' ? setApprovedSelectedId(record.id) : filter === 'Returned' ? setReturnedSelectedId(record.id) : filter === 'Rejected' ? setRejectedSelectedId(record.id) : setAllSelectedId(record.id);
                    return <tr key={record.id} tabIndex={0} aria-selected={active} onClick={selectRecord} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); selectRecord(); } }} className={`cursor-pointer border-t border-line ${active ? 'bg-brand-50/80 dark:bg-brand-900/40' : 'hover:bg-surface'}`}>
                      <td className="px-3 py-3"><strong className="block text-content">{record.title || 'Purchase request'}</strong><span className="mt-1 block text-muted">{requestReference(record.id)} · {record.requester_name || 'Requester'}</span></td>
                      <td className="px-3 py-3">{record.department_name || '—'}</td>
                      <td className="px-3 py-3">{record.cost_centre || '—'}</td>
                      <td className="px-3 py-3 font-bold">{amountIsComplete(record) ? formatMoney(requestAmount(record)) : 'Price pending'}</td>
                      <td className="px-3 py-3"><span className={`whitespace-nowrap rounded-full px-2 py-1 font-semibold ${statusColor}`}>{statusLabel}</span></td>
                      <td className="px-3 py-3 text-muted">{formatDate((filter === 'All' ? record.updated_at : latest?.created_at) || record.updated_at)}</td>
                    </tr>;
                  })}</tbody>
                </table>
              </div>
            </section>
            {selectedReadOnlyRecord && (() => {
              const detail = reviewDetails[selectedReadOnlyRecord.id] ?? selectedReadOnlyRecord;
              const latest = [...(detail.reviews ?? [])].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())[0];
              const extras = detail as RequisitionRecord & { budget_line?: string; budget_line_name?: string };
              return <aside className="rounded-xl border border-line bg-panel p-4" aria-label={`Selected ${filter.toLocaleLowerCase()} request`}>
                <p className="mb-1 text-[9px] font-semibold uppercase tracking-wide text-muted">Selected request</p>
                <h2 className="m-0 text-sm font-bold">{detail.title || 'Purchase request'}</h2>
                <p className="mb-4 mt-1 text-[10px] text-muted">{detail.department_name || 'Department'} · {requestReference(detail.id)}</p>
                {loadingDetailsId === detail.id && <p role="status" className="mb-3 text-[10px] text-muted">Loading request details…</p>}
                <dl className="grid grid-cols-2 gap-x-3 gap-y-3 text-[10px]">
                  <div><dt className="text-muted">Amount</dt><dd className="mb-0 mt-1 font-bold">{amountIsComplete(detail) ? formatMoney(requestAmount(detail)) : 'Price pending'}</dd></div>
                  <div><dt className="text-muted">Budget line</dt><dd className="mb-0 mt-1 font-bold">{extras.budget_line_name || extras.budget_line || 'Not provided'}</dd></div>
                  <div><dt className="text-muted">Department</dt><dd className="mb-0 mt-1 font-bold">{detail.department_name || 'Not provided'}</dd></div>
                  <div><dt className="text-muted">Cost centre</dt><dd className="mb-0 mt-1 font-bold">{detail.cost_centre || 'Not provided'}</dd></div>
                </dl>
                <div className="mt-3 text-[10px]"><h3 className="mb-1 text-[10px] font-medium text-muted">Attachments</h3>{detail.attachments?.length ? <ul className="m-0 grid list-none gap-1 p-0">{detail.attachments.map((attachment) => <li key={attachment.id}><a className="text-sky-800 dark:text-sky-300 underline" href={attachment.file} target="_blank" rel="noreferrer">{attachment.original_name || 'Open attachment'}</a></li>)}</ul> : <p className="m-0 text-muted">No attachments</p>}</div>
                <div className="mt-3 text-[10px]"><h3 className="mb-1 text-[10px] font-medium text-muted">Decision</h3><span className={`whitespace-nowrap rounded-full px-2 py-1 font-semibold ${detail.status === 'APPROVED' ? 'bg-success-bg text-success-text' : detail.status === 'REJECTED' ? 'bg-danger-bg text-danger-text' : detail.status === 'RETURNED_FOR_REVISION' ? 'bg-brand-50 dark:bg-brand-900/40 text-brand-700 dark:text-brand-200' : 'bg-warning-bg text-warning-text'}`}>{detail.status === 'SUBMITTED' ? 'Pending' : detail.status_display || (detail.status === 'APPROVED' ? 'Approved' : detail.status === 'REJECTED' ? 'Rejected' : detail.status === 'RETURNED_FOR_REVISION' ? 'Returned' : 'Pending')}</span></div>
                <div className="mt-3 text-[10px]"><h3 className="mb-1 text-[10px] font-medium text-muted">{filter === 'Approved' ? 'Approval comment' : filter === 'Returned' ? 'Return reason' : filter === 'Rejected' ? 'Rejection reason' : 'Notes'}</h3><p className={`m-0 rounded-lg p-2 text-content ${detail.status === 'APPROVED' ? 'bg-success-bg' : detail.status === 'REJECTED' ? 'bg-danger-bg' : detail.status === 'RETURNED_FOR_REVISION' ? 'bg-brand-50 dark:bg-brand-900/40' : 'bg-warning-bg'}`}>{filter === 'Approved' ? latest?.comment || 'No approval comment recorded.' : filter === 'Returned' ? detail.return_reason || latest?.comment || 'No return reason recorded.' : filter === 'Rejected' ? detail.rejection_reason || latest?.comment || 'No rejection reason recorded.' : detail.comments || detail.justification || latest?.comment || 'No notes recorded.'}</p></div>
              </aside>;
            })()}
          </div>
        ) : <div className="rounded-xl border border-line bg-panel px-4 py-12 text-center"><p className="m-0 text-sm font-semibold">{filter === 'All' ? 'No requests yet' : `No ${filter.toLocaleLowerCase()} requests`}</p><p className="mb-0 mt-1 text-xs text-muted">{filter === 'All' ? 'Requests assigned to your budget approval queue will appear here.' : `Requests you have ${filter.toLocaleLowerCase()} will appear here.`}</p></div>
      ) : filter === 'Pending' ? (
        loading ? <p className="py-10 text-center text-sm text-muted" role="status">Loading pending requests…</p> : displayed.length ? (
          <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1.7fr)_minmax(270px,1fr)]">
            <DataTable
              label="Pending requests"
              minWidthClass="min-w-170"
              rows={displayed}
              rowKey={(record) => record.id}
              activeRow={{
                activeKey: pendingSelectedId,
                onActivate: (record) => setPendingSelectedId(record.id),
              }}
              columns={[
                {
                  key: 'request',
                  header: 'Request',
                  cell: (record) => (
                    <>
                      <strong className="block text-content">{record.title || 'Purchase request'}</strong>
                      <span className="mt-1 block text-muted">
                        {requestReference(record.id)} · {record.requester_name || 'Requester'}
                      </span>
                    </>
                  ),
                },
                { key: 'department', header: 'Department', cell: (record) => record.department_name || '—' },
                { key: 'cost-centre', header: 'Cost centre', cell: (record) => record.cost_centre || '—' },
                {
                  key: 'amount',
                  header: 'Amount',
                  align: 'end',
                  className: 'font-bold',
                  cell: (record) =>
                    amountIsComplete(record) ? formatMoney(requestAmount(record)) : 'Price pending',
                },
                {
                  key: 'budget-check',
                  header: 'Budget check',
                  cell: (record) => {
                    const budgetRecord = reviewDetails[record.id] ?? record;
                    const requestBudget = budgetRecord.department_budget;
                    const availableAfter = budgetAfter(budgetRecord);
                    const budgetStatus = requestBudget
                      ? requestBudget.has_budget
                        ? requestBudget.exceeds_available
                          ? 'Exceeds remaining budget'
                          : 'Budget available'
                        : 'No department budget'
                      : loadingDetailsId === record.id
                        ? 'Checking…'
                        : 'Select to check';
                    return (
                      <span
                        className={`whitespace-nowrap rounded-full px-2 py-1 font-semibold ${budgetStatus === 'Budget available' && (availableAfter ?? -1) >= 0 ? 'bg-success-bg text-success-text' : 'bg-warning-bg text-warning-text'}`}
                      >
                        {budgetStatus}
                      </span>
                    );
                  },
                },
                {
                  key: 'submitted',
                  header: 'Submitted',
                  className: 'text-muted',
                  cell: (record) => formatDate(record.submitted_at || record.created_at),
                },
              ]}
            />
            {displayed.find((record) => record.id === pendingSelectedId) && (() => {
              const selected = displayed.find((record) => record.id === pendingSelectedId)!;
              const detail = reviewDetails[selected.id] ?? selected;
              const extras = detail as RequisitionRecord & { budget_line?: string; budget_line_name?: string };
              const after = budgetAfter(detail);
              return <aside className="rounded-xl border border-line bg-panel p-4" aria-label="Selected pending request">
                <p className="mb-1 text-[9px] font-semibold uppercase tracking-wide text-muted">Selected request</p>
                <h2 className="m-0 text-sm font-bold">{detail.title || 'Purchase request'}</h2>
                <p className="mb-4 mt-1 text-[10px] text-muted">{detail.department_name || 'Department'} · {requestReference(detail.id)}</p>
                {loadingDetailsId === detail.id && <p role="status" className="mb-3 text-[10px] text-muted">Loading request details…</p>}
                <dl className="grid grid-cols-2 gap-x-3 gap-y-3 text-[10px]">
                  <div><dt className="text-muted">Amount</dt><dd className="mb-0 mt-1 font-bold">{amountIsComplete(detail) ? formatMoney(requestAmount(detail)) : 'Price pending'}</dd></div>
                  <div><dt className="text-muted">Budget line</dt><dd className="mb-0 mt-1 font-bold">{extras.budget_line_name || extras.budget_line || 'Not provided'}</dd></div>
                  <div><dt className="text-muted">Department</dt><dd className="mb-0 mt-1 font-bold">{detail.department_name || 'Not provided'}</dd></div>
                  <div><dt className="text-muted">Cost centre</dt><dd className="mb-0 mt-1 font-bold">{detail.cost_centre || 'Not provided'}</dd></div>
                </dl>
                <div className="mt-3 text-[10px]"><h3 className="mb-1 text-[10px] font-medium text-muted">Attachments</h3>{detail.attachments?.length ? <ul className="m-0 grid list-none gap-1 p-0">{detail.attachments.map((attachment) => <li key={attachment.id}><a className="text-sky-800 dark:text-sky-300 underline" href={attachment.file} target="_blank" rel="noreferrer">{attachment.original_name || 'Open attachment'}</a></li>)}</ul> : <p className="m-0 text-muted">No attachments</p>}</div>
                <label className="mt-3 grid gap-1 text-[10px] text-muted">Reason or comment (required to reject or return)
                  <Textarea rows={3} value={decisionNotes[selected.id] ?? ''} onChange={(event) => setDecisionNotes((current) => ({ ...current, [selected.id]: event.target.value }))} className="w-full" />
                </label>
                {detail.department_budget?.exceeds_available && <p role="alert" className="mb-0 mt-2 text-[10px] font-semibold text-danger-text">This request exceeds the remaining department budget by {formatMoney(Math.abs(after ?? 0))}.</p>}
                <div className="mt-3 grid grid-cols-3 gap-2">
                  <button type="button" className="budget-holder-decision-button rounded-lg border px-2 py-2 text-[10px] font-semibold text-white disabled:opacity-50" disabled={savingId === selected.id} onClick={() => openApprovalDialog(reviewDetails[selected.id] ?? selected)}>Approve</button>
                  <button type="button" className="budget-holder-decision-button rounded-lg border px-2 py-2 text-[10px] font-semibold text-white disabled:opacity-50" disabled={savingId === selected.id} onClick={() => { setActionError(''); setActionPage({ type: 'return', record: selected }); }}>Return for correction</button>
                  <button type="button" className="budget-holder-decision-button rounded-lg border px-2 py-2 text-[10px] font-semibold text-white disabled:opacity-50" disabled={savingId === selected.id || !(decisionNotes[selected.id] ?? '').trim()} onClick={() => { setNoteAction('reject'); void decide(selected, 'reject'); }}>Reject</button>
                </div>
              </aside>;
            })()}
          </div>
        ) : <div className="rounded-xl border border-line bg-panel px-4 py-12 text-center"><p className="m-0 text-sm font-semibold">No pending requests</p><p className="mb-0 mt-1 text-xs text-muted">Requests assigned to your budget approval queue will appear here.</p></div>
      ) : loading ? (
        <p className="py-10 text-center text-sm text-muted" role="status">Loading approval queue…</p>
      ) : displayed.length ? (
        <div className="grid gap-3">
          {displayed.map((record) => {
            const amount = requestAmount(record);
            const priced = amountIsComplete(record);
            const after = budgetAfter(record);
            const approvedRecord = record.status === 'APPROVED';
            const rejectedRecord = record.status === 'REJECTED';
            const waitingDecision = record.status === 'SUBMITTED';
            const allocation = Number(record.department_budget?.allocated ?? 0);
            const available = Number(record.department_budget?.available ?? 0);
            const requestBudget = record.department_budget;
            const used = Math.max(0, allocation - available);
            const impactPercent = allocation > 0 ? Math.min(100, Math.round((used / allocation) * 100)) : 0;
            const workflowStages = ['Budget holder', 'Finance', 'CFO', 'Final decision'];
            const currentStageName = (record.current_level_name || '').toLocaleLowerCase();
            const activeStage = approvedRecord || rejectedRecord
              ? workflowStages.length - 1
              : currentStageName.includes('finance') ? 1
                : currentStageName.includes('cfo') ? 2 : 0;
            return (
              <article id={`approval-request-${record.id}`} key={record.id} className={`budget-approval-request-card rounded-xl border bg-panel p-3 sm:p-4 ${focusRequestId === record.id ? 'border-accent ring-2 ring-accent/20' : 'border-line'}`}>
                <header className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-2.5">
                    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-surface text-[10px] font-bold text-muted">BH</span>
                    <div className="min-w-0">
                      <h2 className="m-0 truncate text-sm font-semibold">{record.title || 'Purchase request'} <span className="font-normal text-muted">• {requestReference(record.id)}</span></h2>
                      <p className="mb-0 mt-1 text-[10px] text-muted">Requester · {record.department_name || 'Department not set'}</p>
                      <span className={`mt-1.5 inline-flex rounded-full px-2.5 py-1 text-[9px] font-semibold ${record.is_emergency ? 'bg-warning-bg text-warning-text' : 'bg-warning-bg text-warning-text'}`}>{record.is_emergency ? 'Priority review' : 'Budget review'}</span>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="m-0 text-base font-bold">{priced ? formatMoney(amount) : 'Price pending'}</p>
                    <p className="mb-0 mt-0.5 text-[9px] text-muted">{requestReference(record.id)}</p>
                    <p className="mb-0 text-[9px] text-muted">{approvedRecord ? 'Approved' : rejectedRecord ? 'Rejected' : 'Waiting for your decision'}</p>
                  </div>
                </header>

                {record.workflow_route_is_exception && <div className="mt-3"><ExceptionAuthorizationNotice {...record} /></div>}

                <div className="budget-approval-workflow mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg bg-surface px-3 py-2 text-[9px]" aria-label={`Workflow for ${requestReference(record.id)}`}>
                  {workflowStages.map((stage, index) => <span key={stage} className="contents">
                    {index > 0 && <span className={`px-1 font-bold ${index <= activeStage ? 'text-success-text' : 'text-subtle'}`} aria-hidden="true">→</span>}
                    <span className={`rounded-full px-3 py-1.5 text-center ${index < activeStage || approvedRecord ? 'bg-success-bg font-semibold text-success-text' : index === activeStage && !rejectedRecord ? index === 0 ? 'bg-success-bg font-semibold text-success-text' : 'bg-warning-bg font-semibold text-warning-text' : 'bg-surface font-semibold text-muted'}`}>
                      {index === 0 ? `${index === activeStage && waitingDecision ? '✓ ' : ''}${stage}` : index === 1 ? '2 Finance' : index === 2 ? '3 CFO' : stage}
                    </span>
                    {index === 0 && <span className="text-muted">Submitted</span>}
                    {index === 1 && <span className="text-muted">Validated</span>}
                  </span>)}
                </div>

                <div className="mt-1.5 flex items-center gap-3 rounded-lg border border-line px-3 py-2 text-[9px]">
                  <span className="grid size-6 shrink-0 place-items-center rounded-md bg-brand-50 dark:bg-brand-900/40 text-sm font-bold text-violet-500" aria-hidden="true">✣</span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">Department budget{requestBudget?.financial_year?.name ? ` · ${requestBudget.financial_year.name}` : ''}</span>
                    <span className="block text-muted">Request cost centre: {record.cost_centre || 'Not specified'}</span>
                    {requestBudget?.has_budget ? (
                      <span className="block text-muted">Allocated {formatMoney(requestBudget.allocated)} · Available before request {formatMoney(requestBudget.available)} · Request {formatMoney(requestBudget.request_total, { missing: 'Price unavailable' })} · After request {formatMoney(requestBudget.available_after_request, { missing: 'Unavailable' })}</span>
                    ) : (
                      <span className="block text-muted">{requestBudget ? 'No budget allocation is configured for this department and financial year.' : 'Department budget details are unavailable; approval is blocked until they load.'}</span>
                    )}
                    <span className="block text-subtle">Budget availability is checked across the department; requests are not assigned to individual budget lines.</span>
                  </span>
                  {requestBudget?.has_budget && allocation > 0 && <span className="shrink-0 font-semibold text-content">{impactPercent}% used</span>}
                </div>

                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  <ApprovalRowActions
                    reference={requestReference(record.id)}
                    view={{ hint: 'Review request', onClick: () => setReviewPageId(record.id) }}
                    approve={waitingDecision ? { disabled: savingId === record.id, hint: budgetError || (after == null ? 'A live budget balance is required before approval.' : after < 0 ? 'This request exceeds the available budget.' : undefined), onClick: () => openApprovalDialog(reviewDetails[record.id] ?? record) } : undefined}
                    reject={waitingDecision ? { disabled: savingId === record.id, onClick: () => { const closing = noteForId === record.id && noteAction === 'reject'; if (!closing) setDecisionNotes((current) => ({ ...current, [record.id]: '' })); setNoteForId(closing ? null : record.id); setNoteAction('reject'); setActionError(''); } } : undefined}
                    returnForRevision={waitingDecision ? { disabled: savingId === record.id, onClick: () => { setActionError(''); setActionPage({ type: 'return', record }); } } : undefined}
                    returnLabel="Request changes"
                  />
                  {!waitingDecision && <span className="rounded-full bg-surface px-2.5 py-1 text-[9px] font-semibold text-muted">{record.status_display || record.status}</span>}
                  <button type="button" className="ml-auto text-[10px] font-medium text-muted hover:text-content" disabled={loadingDetailsId === record.id} onClick={() => void toggleRequestDetails(record)}>{expandedRequestId === record.id ? 'Hide details' : 'View details'}</button>
                </div>

                {waitingDecision && !previewData && noteForId === record.id && (
                  <div className="mt-2 rounded-md border border-line bg-surface p-3">
                    <label className="flex flex-col gap-1 text-[10px] font-medium text-muted">
                      <span>{noteAction === 'reject' ? 'Reason for rejection (required)' : 'Reason for requesting changes (required)'}</span>
                      <Textarea required aria-label={noteAction === 'reject' ? 'Required rejection reason' : 'Required reason for changes'} rows={2} value={decisionNotes[record.id] ?? ''} onChange={(event) => setDecisionNotes((current) => ({ ...current, [record.id]: event.target.value }))} placeholder={noteAction === 'reject' ? 'Explain why this request cannot be approved' : 'Explain what the requester needs to correct'} className="w-full" />
                      {noteAction === 'reject' && <span className="font-normal text-muted">The requester will receive this reason in a notification.</span>}
                    </label>
                    <div className="mt-2 flex justify-end"><button type="button" className={noteAction === 'reject' ? 'danger-button !px-3 !py-1.5' : 'secondary-button !px-3 !py-1.5'} disabled={!(decisionNotes[record.id] ?? '').trim() || savingId === record.id} onClick={() => void decide(record, noteAction)}>{savingId === record.id ? 'Saving…' : noteAction === 'reject' ? 'Confirm rejection' : 'Send back with reason'}</button></div>
                  </div>
                )}

                {requestBudget?.has_budget && requestBudget.exceeds_available && <p role="alert" className="mb-0 mt-2 rounded-md border border-danger-border bg-danger-bg px-3 py-2 text-[10px] font-semibold text-danger-text">Insufficient department budget: this request exceeds the available balance by {formatMoney(Math.abs(after ?? 0))}. Budget Holder approval is blocked.</p>}
                {requestBudget && !requestBudget.has_budget && <p role="alert" className="mb-0 mt-2 rounded-md border border-warning-border bg-warning-bg px-3 py-2 text-[10px] font-semibold text-warning-text">No department budget is available for this financial year. Budget Holder approval is blocked.</p>}

                {expandedRequestId === record.id && (
                  <section className="mt-3 rounded-md border border-line bg-surface p-3" aria-label={`Details for ${requestReference(record.id)}`}>
                    {loadingDetailsId === record.id ? <p role="status" className="m-0 text-xs text-muted">Loading request details…</p> : (() => {
                      const detail = reviewDetails[record.id];
                      if (!detail) return <p className="m-0 text-xs text-muted">Request details are unavailable.</p>;
                      return <div className="grid gap-3 text-xs">
                        <div><h3 className="m-0 text-xs font-semibold">Justification</h3><p className="mb-0 mt-1 whitespace-pre-wrap text-muted">{detail.justification || detail.emergency_justification || 'No justification was provided.'}</p></div>
                        <div><h3 className="m-0 text-xs font-semibold">Items</h3>{detail.items.length ? <div className="mt-1 overflow-x-auto"><table className="w-full min-w-[420px] text-left"><thead><tr className="border-b border-line text-[10px] text-muted"><th className="py-1.5 pr-3">Item</th><th className="px-2 py-1.5 text-right">Quantity</th><th className="px-2 py-1.5 text-right">Unit cost</th><th className="py-1.5 pl-2 text-right">Line total</th></tr></thead><tbody>{detail.items.map((item, index) => { const unitCost = item.unit_price == null ? null : Number(item.unit_price); const lineTotal = unitCost == null ? null : unitCost * item.quantity; return <tr key={item.id || index} className="border-b border-line last:border-0"><td className="py-2 pr-3">{item.item_name || item.custom_name || item.catalogue_item_name || 'Request item'}{item.custom_details && <small className="block text-muted">{item.custom_details}</small>}</td><td className="px-2 py-2 text-right">{item.quantity} {item.unit || ''}</td><td className="px-2 py-2 text-right">{unitCost == null ? 'Price pending' : formatMoney(unitCost)}</td><td className="py-2 pl-2 text-right">{lineTotal == null ? '—' : formatMoney(lineTotal)}</td></tr>; })}</tbody></table></div> : <p className="mb-0 mt-1 text-muted">No items listed.</p>}</div>
                        {detail.technical_specifications && <div><h3 className="m-0 text-xs font-semibold">Specifications</h3><p className="mb-0 mt-1 whitespace-pre-wrap text-muted">{detail.technical_specifications}</p></div>}
                        <div><h3 className="m-0 text-xs font-semibold">Supporting documents</h3>{detail.attachments?.length ? <ul className="mb-0 mt-1 grid list-none gap-1 p-0">{detail.attachments.map((attachment) => <li key={attachment.id}><a className="text-sky-800 dark:text-sky-300 underline" href={attachment.file} target="_blank" rel="noreferrer">{attachment.original_name || 'Open attachment'}</a></li>)}</ul> : <p className="mb-0 mt-1 text-muted">No supporting documents attached.</p>}</div>
                        {detail.reviews?.length ? <div><h3 className="m-0 text-xs font-semibold">Decision history</h3><ol className="mb-0 mt-1 grid list-none gap-2 p-0">{detail.reviews.map((review) => <li key={review.id} className="rounded-md border border-line bg-panel p-2"><p className="m-0 font-medium">{review.decision_display} · {review.level_name || 'Approval stage'}</p><p className="mb-0 mt-1 text-muted">{review.reviewer_name || 'Reviewer'} · {formatDateTime(review.created_at)}</p>{review.comment && <p className="mb-0 mt-1 whitespace-pre-wrap text-muted">{review.comment}</p>}</li>)}</ol></div> : null}
                      </div>;
                    })()}
                  </section>
                )}

              </article>
            );
          })}
        </div>
      ) : (
        <div className="rounded-xl border border-line bg-panel px-4 py-12 text-center">
          <span className="mx-auto mb-3 grid size-10 place-items-center rounded-full bg-surface text-muted"><LuFileText size={18} /></span>
          <p className="m-0 text-sm font-semibold">No pending requests</p>
          <p className="mb-0 mt-1 text-xs text-muted">Requests assigned to your budget approval queue will appear here.</p>
        </div>
      )}
      {approvalDialogRecord && <ApprovalReviewDialog
        key={approvalDialogRecord.id}
        record={reviewDetails[approvalDialogRecord.id] ?? approvalDialogRecord}
        loading={loadingDetailsId === approvalDialogRecord.id && !isReviewDetail(reviewDetails[approvalDialogRecord.id])}
        canReview={(reviewDetails[approvalDialogRecord.id] ?? approvalDialogRecord).status === 'SUBMITTED' && (reviewDetails[approvalDialogRecord.id] ?? approvalDialogRecord).can_review === true}
        canApprove={canApprove(reviewDetails[approvalDialogRecord.id] ?? approvalDialogRecord)}
        saving={savingId === approvalDialogRecord.id}
        error={actionError}
        onClose={() => { setApprovalDialogRecord(null); setActionError(''); }}
        onApprove={approveFromDialog}
        onReject={rejectFromDialog}
      />}
      {delegationOpen && <DelegationFormDialog onClose={() => setDelegationOpen(false)} />}
    </DashboardPageLayout>
  );
}
