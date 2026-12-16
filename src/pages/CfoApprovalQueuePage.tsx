import { useEffect, useMemo, useState } from 'react';
import { LuArrowLeft, LuCheck, LuUsers } from 'react-icons/lu';
import { BudgetSubmissions } from '../components/budget-holder/BudgetSubmissions.tsx';
import { EmergencyApprovalBanner } from '../components/approvals/EmergencyApprovalBanner.tsx';
import { EmergencyDueChip } from '../components/approvals/EmergencyDueChip.tsx';
import { DataTable } from '../components/data/index.ts';
import { FinanceAlert } from '../components/finance/FinanceAlert.tsx';
import { BoardReviewPanel } from '../components/board/BoardReviewPanel.tsx';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import { UnderlineTabs } from '../components/shared/UnderlineTabs.tsx';
import { DelegationFormDialog } from '../components/shared/DelegationFormDialog.tsx';
import { TableToolbar } from '../design-system/index.ts';
import { SearchInput, Select } from '../design-system/ui/index.ts';
import { formatDate, formatMoney } from '../lib/format/index.ts';
import { requisitionsApi, type RequisitionRecord } from '../api/requisitions/requisitions.ts';
import { requestAmount } from '../utils/approvalQueue.ts';
import RequestDetailsPage from './RequestDetailsPage.tsx';
import { WorkActivitySummary, WorkActivityFilter, useWorkActivityFilter } from '../components/shared/WorkActivity.tsx';

type QueueTab = 'Awaiting decision' | 'Exceptions' | 'Approved' | 'Returned' | 'Rejected' | 'All';
const tabs: QueueTab[] = [
  'All',
  'Awaiting decision',
  'Exceptions',
  'Approved',
  'Rejected',
  'Returned',
];
const requestRef = (id: number) => `REQ-${String(id).padStart(4, '0')}`;
const awaitingDecision = (record: RequisitionRecord) =>
  record.status === 'SUBMITTED' && record.can_review === true;
const isException = (record: RequisitionRecord) =>
  Boolean(
    record.workflow_route_is_exception ||
      record.department_budget?.exceeds_available ||
      record.sourcing_status === 'REJECTED',
  );
const isReturned = (record: RequisitionRecord) =>
  record.status === 'RETURNED' || record.status === 'RETURNED_FOR_REVISION';
const isApproved = (record: RequisitionRecord) =>
  record.status === 'APPROVED' || record.status === 'VERIFIED';

export function CfoApprovalQueuePage({
  showHeader = true,
  onBackToApproval,
}: {
  showHeader?: boolean;
  onBackToApproval?: () => void;
} = {}) {
  const [records, setRecords] = useState<RequisitionRecord[]>([]);
  const activity = useWorkActivityFilter(records);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const [tab, setTab] = useState<QueueTab>('All');
  const [search, setSearch] = useState('');
  const [department, setDepartment] = useState('All departments');
  const [budgetStatus, setBudgetStatus] = useState('All budget statuses');
  const [detailId, setDetailId] = useState<number | null>(null);
  const [exceptionDetailId, setExceptionDetailId] = useState<number | null>(null);
  const [delegateOpen, setDelegateOpen] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    void requisitionsApi
      .listReview('', 100, controller.signal)
      .then((items) => {
        if (!controller.signal.aborted) {
          setRecords(items.filter((item) => item.status !== 'DRAFT'));
        }
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) {
          setRecords([]);
          setError(
            reason instanceof Error
              ? reason.message
              : 'Executive approval queue could not be loaded.',
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [revision]);

  function refresh() {
    setLoading(true);
    setError('');
    setRevision((value) => value + 1);
  }

  const departments = [
    ...new Set(records.map((record) => record.department_name || '—')),
  ].sort();
  const budgetStatuses = [
    ...new Set(
      records.map((record) =>
        !record.department_budget?.has_budget
          ? 'Budget check unavailable'
          : record.department_budget.exceeds_available
            ? 'Over budget'
            : 'Within budget',
      ),
    ),
  ];
  const emergencyAwaiting = records.filter(
    (record) => record.is_emergency && awaitingDecision(record),
  );
  const counts: Record<QueueTab, number> = {
    'Awaiting decision': records.filter(awaitingDecision).length,
    Exceptions: records.filter(isException).length,
    Approved: records.filter(isApproved).length,
    Returned: records.filter(isReturned).length,
    Rejected: records.filter((record) => record.status === 'REJECTED').length,
    All: records.length,
  };
  const visible = useMemo(
    () =>
      records.filter((record) => {
        if (!activity.matches(record)) return false;
        const status = !record.department_budget?.has_budget
          ? 'Budget check unavailable'
          : record.department_budget.exceeds_available
            ? 'Over budget'
            : 'Within budget';
        const matchesTab =
          tab === 'All' ||
          (tab === 'Exceptions'
            ? isException(record)
            : tab === 'Awaiting decision'
              ? awaitingDecision(record)
              : tab === 'Approved'
                ? isApproved(record)
                : tab === 'Returned'
                  ? isReturned(record)
                  : record.status === 'REJECTED');
        const text =
          `${requestRef(record.id)} ${record.title} ${record.department_name ?? ''} ${record.requester_name ?? ''}`.toLowerCase();
        return (
          matchesTab &&
          (department === 'All departments' || (record.department_name || '—') === department) &&
          (budgetStatus === 'All budget statuses' || status === budgetStatus) &&
          (!search.trim() || text.includes(search.trim().toLowerCase()))
        );
      }),
    [activity.matches, records, tab, department, budgetStatus, search],
  );

  if (exceptionDetailId !== null) {
    const record = records.find((item) => item.id === exceptionDetailId);
    if (record) {
      return (
        <CfoExceptionReviewScreen
          record={record}
          onBack={() => setExceptionDetailId(null)}
          onDecisionSaved={() => {
            setExceptionDetailId(null);
            refresh();
          }}
        />
      );
    }
  }

  if (detailId !== null) {
    const record = records.find((item) => item.id === detailId);
    return (
      <DashboardPageLayout
        eyebrow="CFO / Approval queue / Request review"
        title="Review request"
        description="Review request details and workflow history before making an executive decision."
        className="cfo-approval-queue"
        controls={
          <button
            type="button"
            onClick={() => {
              setDetailId(null);
              refresh();
            }}
            className="rounded-lg border border-line bg-panel px-3 py-2 text-xs font-semibold text-content hover:bg-surface"
          >
            Back to queue
          </button>
        }
      >
        <BoardReviewPanel requestId={detailId} />
        <RequestDetailsPage
          requestId={String(detailId)}
          onBack={() => {
            setDetailId(null);
            refresh();
          }}
          onEditReturned={() => undefined}
          canReview={record?.can_review === true}
          canReturn={record?.can_review === true}
          reviewMode
          showTrackingApprovalHistory
          withoutAuth={false}
          approvalReviewDesign
        />
      </DashboardPageLayout>
    );
  }

  const backButton = onBackToApproval ? (
    <button
      type="button"
      onClick={onBackToApproval}
      className="inline-flex items-center gap-2 rounded-lg border border-line bg-panel px-3 py-2 text-xs font-semibold text-content hover:border-accent hover:bg-surface"
    >
      <LuArrowLeft size={14} aria-hidden="true" />
      Back to Approval
    </button>
  ) : null;
  const delegateButton = (
    <button
      type="button"
      onClick={() => setDelegateOpen(true)}
      className="inline-flex items-center gap-2 rounded-lg border border-line bg-panel px-3 py-2 text-xs font-semibold text-content hover:border-accent hover:bg-surface"
    >
      <LuUsers size={14} aria-hidden="true" />
      Delegate
    </button>
  );

  return (
    <DashboardPageLayout
      showHeader={showHeader}
      eyebrow="Home / Executive / Approval queue"
      title="Approval queue"
      description="Review requisitions waiting for executive approval. Approve, return with a comment, or reject with a reason."
      className={`cfo-approval-queue ${showHeader ? '' : '!p-0'}`}
      controls={
        <div className="flex flex-wrap justify-end gap-2">
          {backButton}
          {delegateButton}
        </div>
      }
    >
      {!showHeader && (
        <div className="flex flex-wrap justify-end gap-2">
          {backButton}
          {delegateButton}
        </div>
      )}
      <BudgetSubmissions />
      {error && (
        <FinanceAlert tone="error">
          <div className="flex items-center justify-between gap-3">
            <span>{error}</span>
            <button
              type="button"
              className="font-semibold underline"
              onClick={refresh}
            >
              Retry
            </button>
          </div>
        </FinanceAlert>
      )}
      <EmergencyApprovalBanner
        requests={emergencyAwaiting}
        onReview={(record) => setDetailId(record.id)}
      />
      <WorkActivityFilter filter={activity}/>
      <UnderlineTabs<QueueTab>
        label="Executive approval queue status"
        value={tab}
        onChange={setTab}
        items={tabs.map((item) => ({ value: item, label: item, count: loading ? '—' : counts[item] }))}
      />
      <DataTable
        label="Executive approval requests"
        minWidthClass="min-w-230 cfo-approval-queue-table-layout"
        rows={visible}
        rowKey={(record) => record.id}
        toolbar={
          <TableToolbar
            className="cfo-table-toolbar"
            search={
              <SearchInput
                value={search}
                onValueChange={setSearch}
                placeholder="Search requests…"
                aria-label="Search requests"
              />
            }
            filters={
              <>
                <label className="sr-only" htmlFor="cfo-queue-department">
                  Department
                </label>
                <Select
                  id="cfo-queue-department"
                  value={department}
                  onChange={(event) => setDepartment(event.target.value)}
                >
                  <option>All departments</option>
                  {departments.map((item) => (
                    <option key={item}>{item}</option>
                  ))}
                </Select>
                <label className="sr-only" htmlFor="cfo-queue-budget">
                  Budget status
                </label>
                <Select
                  id="cfo-queue-budget"
                  value={budgetStatus}
                  onChange={(event) => setBudgetStatus(event.target.value)}
                >
                  <option>All budget statuses</option>
                  {budgetStatuses.map((item) => (
                    <option key={item}>{item}</option>
                  ))}
                </Select>
              </>
            }
          />
        }
        empty={{
          title: loading ? 'Loading executive approval queue…' : 'No requests match these filters.',
        }}
        summary={`Showing ${visible.length} of ${records.length} · Soonest needed first`}
        footerNote={`${counts['Awaiting decision']} awaiting decision`}
        columns={[
          {
            key: 'request-no',
            header: 'Request No.',
            className: 'font-semibold',
            cell: (record) => requestRef(record.id),
          },
          {
            key: 'description',
            header: 'Description',
            className: 'max-w-44',
            cell: (record) => (
              <>
                <span className="block line-clamp-2">{record.title || 'Purchase request'}</span>
                <WorkActivitySummary record={record}/>
                {record.is_emergency && (
                  <span className="mt-1 inline-flex rounded bg-red-100 px-1.5 py-0.5 text-[9px] font-semibold text-red-700">
                    Emergency request
                  </span>
                )}
              </>
            ),
          },
          {
            key: 'department',
            header: 'Department',
            cell: (record) => record.department_name || '—',
          },
          {
            key: 'requested-by',
            header: 'Requested by',
            cell: (record) => record.requester_name || '—',
          },
          {
            key: 'value-ugx',
            header: 'Value (UGX)',
            align: 'end',
            className: 'whitespace-nowrap font-semibold',
            cell: (record) => formatMoney(requestAmount(record)),
          },
          {
            key: 'budget-status',
            header: 'Budget status',
            cell: (record) => {
              const budget = record.department_budget;
              const exception = isException(record);
              return (
                <span
                  className={`inline-block max-w-full whitespace-normal break-words rounded-full px-2 py-1 text-center text-[9px] font-semibold ${
                    !budget?.has_budget || exception
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-emerald-100 text-emerald-800'
                  }`}
                >
                  {!budget?.has_budget
                    ? 'Budget check unavailable'
                    : budget.exceeds_available
                      ? `Over by ${formatMoney(
                          Math.max(
                            0,
                            Number(budget.request_total ?? requestAmount(record) ?? 0) -
                              Number(budget.available),
                          ),
                        )}`
                      : record.sourcing_status === 'REJECTED'
                        ? 'Quotation blocked'
                        : 'Within budget'}
                </span>
              );
            },
          },
          {
            key: 'stage',
            header: 'Stage',
            className: 'max-w-36',
            cell: (record) => {
              const stage = isApproved(record)
                ? 'Approved'
                : isReturned(record)
                  ? 'Returned'
                  : record.status === 'REJECTED'
                    ? 'Rejected'
                    : isException(record)
                      ? 'Exception handling'
                      : record.current_level_name || 'Final decision';
              return (
                <>
                  {stage}
                  {record.is_emergency && (
                    <small className="block text-[9px] text-muted">Emergency request</small>
                  )}
                </>
              );
            },
          },
          {
            key: 'needed-by',
            header: 'Needed by',
            cell: (record) => (
              <div className="grid justify-items-start gap-1">
                <span>{formatDate(record.required_date)}</span>
                {record.is_emergency && <EmergencyDueChip requiredDate={record.required_date} />}
              </div>
            ),
          },
          {
            key: 'action',
            header: 'Action',
            cell: (record) => {
              const handleException = isException(record) && tab === 'Exceptions';
              return (
                <button
                  type="button"
                  onClick={() =>
                    handleException
                      ? setExceptionDetailId(record.id)
                      : setDetailId(record.id)
                  }
                  className="inline-flex max-w-full whitespace-normal break-words rounded-md border border-line px-2.5 py-1.5 text-center text-[10px] font-semibold text-content hover:border-accent hover:bg-surface"
                >
                  {handleException ? 'Handle exception' : 'View'}
                </button>
              );
            },
          },
        ]}
      />
      {delegateOpen && <DelegationFormDialog onClose={() => setDelegateOpen(false)} />}
    </DashboardPageLayout>
  );
}

function CfoExceptionReviewScreen({
  record,
  onBack,
  onDecisionSaved,
}: {
  record: RequisitionRecord;
  onBack: () => void;
  onDecisionSaved: () => void;
}) {
  const [furtherApproval, setFurtherApproval] = useState(true);
  const [decision, setDecision] = useState<'return' | 'reject' | null>(null);
  const [reason, setReason] = useState('');
  const [decisionError, setDecisionError] = useState('');
  const [saving, setSaving] = useState(false);
  const requested = requestAmount(record);
  const budget = record.department_budget;
  const available = Number(budget?.available ?? 0);
  const shortfall =
    requested == null ? null : Math.max(0, requested - available);

  async function submitReview(action: 'forward' | 'approve' | 'return' | 'reject') {
    if ((action === 'return' || action === 'reject') && reason.trim().length < 3) {
      setDecisionError(
        `Enter a reason to ${action === 'return' ? 'return' : 'reject'} this request.`,
      );
      return;
    }

    setSaving(true);
    setDecisionError('');
    try {
      if (action === 'return') {
        await requisitionsApi.returnForRevision(record.id, reason.trim());
      } else if (action === 'reject') {
        await requisitionsApi.reject(record.id, reason.trim());
      } else {
        await requisitionsApi.approve(
          record.id,
          false,
          action === 'approve'
            ? 'Approved with budget exception.'
            : 'Exception reviewed; continue through the configured approval workflow.',
        );
      }
      window.dispatchEvent(
        new CustomEvent('greenhill:records-changed', {
          detail: { path: '/api/requisitions/' },
        }),
      );
      onDecisionSaved();
    } catch (cause: unknown) {
      setDecisionError(
        cause instanceof Error ? cause.message : 'The decision could not be saved.',
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <DashboardPageLayout
      eyebrow={`Home / Executive / Approval queue / Exceptions / ${requestRef(record.id)}`}
      title={`${requestRef(record.id)} · ${record.title || 'Purchase request'}`}
      description="Review the budget exception and choose how it should proceed."
      className="cfo-approval-queue"
      controls={
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 rounded-lg border border-line bg-panel px-3 py-2 text-xs font-semibold text-content hover:bg-surface"
        >
          <LuArrowLeft size={14} aria-hidden="true" />
          Back to approval queue
        </button>
      }
    >
      {decisionError && <FinanceAlert tone="error">{decisionError}</FinanceAlert>}
      <section className="grid gap-3 sm:grid-cols-3" aria-label="Exception request summary">
        <ExceptionMetric label="Requested amount" value={formatMoney(requested)} />
        <ExceptionMetric label="Available balance" value={formatMoney(available)} />
        <ExceptionMetric
          label="Budget shortfall"
          value={shortfall == null ? 'Unavailable' : formatMoney(shortfall)}
        />
      </section>
      <div className="mt-3 grid gap-3 xl:grid-cols-2">
        <section className="rounded-xl border border-line bg-panel p-4">
          <h2 className="mb-3 mt-0 text-sm font-bold">Request details</h2>
          <dl className="m-0 grid gap-2 text-xs">
            {[
              ['Department', record.department_name || '—'],
              ['Requested by', record.requester_name || '—'],
              ['Needed by', formatDate(record.required_date)],
              ['Verification', record.finance_budget_validation?.message || 'Not available'],
              ['Budget line', record.cost_centre || record.category || 'Not specified'],
              ['Exception', record.exception_reason || (record.sourcing_status === 'REJECTED' ? 'Quotation or sourcing exception requires executive review.' : 'The requested amount exceeds the available budget.')],
            ].map(([label, value]) => (
              <div key={label} className="flex justify-between gap-3 border-b border-line pb-2">
                <dt className="text-muted">{label}</dt>
                <dd className="m-0 max-w-[65%] text-right font-semibold">{value}</dd>
              </div>
            ))}
          </dl>
        </section>
        <div className="grid content-start gap-3">
          <BoardReviewPanel requestId={record.id} />
          <section className="rounded-xl border border-line bg-panel p-4">
            <h2 className="mb-2 mt-0 text-sm font-bold">Exception handling</h2>
            <label className="flex items-start gap-2 text-xs">
              <input
                type="checkbox"
                checked={furtherApproval}
                onChange={(event) => setFurtherApproval(event.target.checked)}
              />
              Send this request to the next configured approver
            </label>
            <button
              type="button"
              disabled={saving}
              className="mt-3 w-full rounded-lg border border-line bg-panel px-3 py-2 text-xs font-semibold text-content hover:bg-surface disabled:opacity-60"
              onClick={() => void submitReview(furtherApproval ? 'forward' : 'approve')}
            >
              {saving ? 'Saving…' : furtherApproval ? 'Send to next approver' : 'Record final approval'}
            </button>
          </section>
          <section className="rounded-xl border border-line bg-panel p-4">
            <h2 className="mb-2 mt-0 text-sm font-bold">Final decision</h2>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={saving}
                className="rounded-lg border border-line px-3 py-2 text-xs font-semibold disabled:opacity-60"
                onClick={() => void submitReview('approve')}
              >
                <LuCheck className="mr-1 inline" size={13} aria-hidden="true" />
                Approve with exception
              </button>
              <button
                type="button"
                disabled={saving}
                className="rounded-lg border border-line px-3 py-2 text-xs font-semibold disabled:opacity-60"
                onClick={() => {
                  setDecision('return');
                  setReason('');
                  setDecisionError('');
                }}
              >
                Return with comment
              </button>
              <button
                type="button"
                disabled={saving}
                className="rounded-lg border border-rose-300 px-3 py-2 text-xs font-semibold text-rose-700 disabled:opacity-60"
                onClick={() => {
                  setDecision('reject');
                  setReason('');
                  setDecisionError('');
                }}
              >
                Reject with reason
              </button>
            </div>
            {decision && (
              <div className="mt-3 grid gap-2">
                <label className="grid gap-1 text-xs font-semibold text-muted">
                  {decision === 'return' ? 'Comment for requester' : 'Reason for rejection'}
                  <textarea
                    value={reason}
                    onChange={(event) => setReason(event.target.value)}
                    rows={3}
                    maxLength={1000}
                    className="rounded-lg border border-line bg-surface p-2 text-xs text-content"
                  />
                </label>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    className="rounded-lg border border-line px-3 py-2 text-xs font-semibold"
                    onClick={() => setDecision(null)}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={saving || reason.trim().length < 3}
                    className="rounded-lg bg-accent px-3 py-2 text-xs font-semibold text-white disabled:opacity-60"
                    onClick={() => void submitReview(decision)}
                  >
                    {saving
                      ? 'Saving…'
                      : decision === 'return'
                        ? 'Submit return'
                        : 'Submit rejection'}
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </DashboardPageLayout>
  );
}

function ExceptionMetric({ label, value }: { label: string; value: string }) {
  return (
    <article className="rounded-xl border border-line bg-panel p-4">
      <p className="m-0 text-[10px] font-semibold uppercase tracking-wide text-muted">{label}</p>
      <strong className="mt-2 block text-base">{value}</strong>
    </article>
  );
}
