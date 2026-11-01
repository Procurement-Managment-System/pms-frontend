import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { LuCheck, LuFileText, LuRefreshCw, LuSearch, LuTriangleAlert } from 'react-icons/lu';
import { requisitionsApi, type RequisitionRecord } from '../api/requisitions/requisitions.ts';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import '../styles/financeApprovalQueue.css';

const money = new Intl.NumberFormat('en-UG', {
  style: 'currency',
  currency: 'UGX',
  maximumFractionDigits: 0,
});

function requestAmount(record: RequisitionRecord) {
  return Number(
    record.department_budget?.request_total ??
      record.estimated_total ??
      record.items.reduce(
        (total, item) => total + Number(item.unit_price || 0) * Number(item.quantity || 0),
        0,
      ),
  );
}

function reference(id: number) {
  return `REQ-${String(id).padStart(4, '0')}`;
}

function displayStatus(record: RequisitionRecord): string {
  if (record.status === 'APPROVED') return 'Approved';
  if (record.status === 'REJECTED') return 'Rejected';
  if (record.status === 'RETURNED' || record.status === 'RETURNED_FOR_REVISION') return 'Returned';
  return 'Pending';
}

export function FinanceApprovalQueuePage() {
  const [records, setRecords] = useState<RequisitionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [rowError, setRowError] = useState<Record<number, string>>({});
  const [savingId, setSavingId] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const [reasons, setReasons] = useState<Record<number, string>>({});

  async function loadQueue(isRefresh = false) {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setLoadError('');
    try {
      const items = await requisitionsApi.listForReview();
      setRecords(items);
    } catch (reason: unknown) {
      setLoadError(
        reason instanceof Error ? reason.message : 'Finance approvals could not be loaded.',
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    void loadQueue();
  }, []);

  const filtered = useMemo(
    () =>
      records.filter((record) => {
        const text =
          `${record.title} ${reference(record.id)} ${record.department_name ?? ''} ${record.requester_name ?? ''}`.toLocaleLowerCase();
        return text.includes(search.toLocaleLowerCase().trim());
      }),
    [records, search],
  );

  const pending = records.filter((record) => record.status === 'SUBMITTED' && record.can_review);
  const pendingValue = pending.reduce((sum, record) => sum + requestAmount(record), 0);
  const sufficientValidations = records.filter(
    (record) => record.finance_budget_validation?.is_sufficient,
  ).length;

  async function validateBudget(record: RequisitionRecord) {
    setSavingId(record.id);
    setRowError((current) => ({ ...current, [record.id]: '' }));
    try {
      const validation = await requisitionsApi.validateFinanceBudget(record.id);
      setRecords((current) =>
        current.map((item) =>
          item.id === record.id
            ? {
                ...item,
                finance_budget_validation: validation,
                can_validate_budget: !validation.is_sufficient,
              }
            : item,
        ),
      );
      await loadQueue(true);
    } catch (reason: unknown) {
      setRowError((current) => ({
        ...current,
        [record.id]:
          reason instanceof Error ? reason.message : 'Budget validation failed. Try again.',
      }));
    } finally {
      setSavingId(null);
    }
  }

  async function decide(record: RequisitionRecord, decision: 'approve' | 'reject') {
    const reason = reasons[record.id]?.trim() ?? '';
    if (decision === 'reject' && !reason) {
      setRowError((current) => ({
        ...current,
        [record.id]: 'Enter a reason before rejecting this request.',
      }));
      return;
    }
    if (decision === 'approve' && !record.finance_budget_validation?.is_sufficient) {
      setRowError((current) => ({
        ...current,
        [record.id]: 'Validate sufficient funds before approving this request.',
      }));
      return;
    }

    setSavingId(record.id);
    setRowError((current) => ({ ...current, [record.id]: '' }));
    try {
      const updated =
        decision === 'approve'
          ? await requisitionsApi.approve(record.id)
          : await requisitionsApi.reject(record.id, reason);
      setRecords((current) =>
        current.map((item) => (item.id === updated.id ? { ...item, ...updated } : item)),
      );
      setReasons((current) => ({ ...current, [record.id]: '' }));
      await loadQueue(true);
    } catch (reason: unknown) {
      setRowError((current) => ({
        ...current,
        [record.id]:
          reason instanceof Error ? reason.message : 'The Finance decision could not be saved.',
      }));
    } finally {
      setSavingId(null);
    }
  }

  return (
    <DashboardPageLayout
      eyebrow="Finance / Approval queue"
      title="Open pending approvals"
      description="Review live requests, validate available department funds, and record your Finance decision."
      className="finance-dashboard"
      controls={
        <>
          <label className="executive-search !h-9 !w-48 !justify-self-auto">
            <LuSearch size={15} aria-hidden="true" />
            <input
              aria-label="Search approvals"
              placeholder="Search title, ID or department"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <button
            type="button"
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-panel px-3 text-xs font-semibold"
            onClick={() => void loadQueue(true)}
            disabled={refreshing}
          >
            <LuRefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />
            Refresh
          </button>
        </>
      }
    >
      {loadError && (
        <div
          role="alert"
          className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs text-rose-800"
        >
          {loadError}
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        <Metric
          label="Pending approvals"
          value={String(pending.length)}
          note="Live requests assigned to Finance"
          icon={<LuFileText />}
        />
        <Metric
          label="Pending value"
          value={money.format(pendingValue)}
          note="Requested amount across open approvals"
          icon={<LuTriangleAlert />}
        />
        <Metric
          label="Funds validated"
          value={String(sufficientValidations)}
          note="Requests with a sufficient Finance check"
          icon={<LuCheck />}
        />
      </div>

      <section className="executive-panel finance-approval-queue overflow-hidden rounded-xl border border-line bg-panel">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
          <div>
            <h2 className="m-0 text-sm font-bold">Approval queue</h2>
            <p className="mb-0 mt-1 text-xs text-muted">Requests requiring Finance review</p>
          </div>
        </div>
        <div className="flex items-center justify-between border-b border-line bg-surface/60 px-4 py-2 text-[10px] text-muted">
          <span>
            {filtered.length} request{filtered.length === 1 ? '' : 's'}
          </span>
        </div>
        {loading ? (
          <p className="p-8 text-center text-sm text-muted" role="status">
            Loading Finance approvals…
          </p>
        ) : (
          <div className="divide-y divide-line">
            {filtered.map((record) => {
              const validation = record.finance_budget_validation;
              const budget = record.department_budget;
              const amount = requestAmount(record);
              const status = displayStatus(record);
              const actionable = status === 'Pending' && record.can_review;
              const isSaving = savingId === record.id;
              return (
                <article key={record.id} className="finance-approval-item p-4">
                  <div className="finance-approval-item-header flex flex-wrap items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-3">
                      <span className="rounded-lg bg-surface p-2 text-muted">
                        <LuFileText size={17} />
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="m-0 text-sm font-bold">
                            {record.title || 'Purchase request'}
                          </h3>
                          <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[9px] font-bold text-amber-800">
                            {status}
                          </span>
                        </div>
                        <p className="mb-0 mt-1 text-[11px] text-muted">
                          {reference(record.id)} ·{' '}
                          {record.department_name || 'Department not specified'} · Requested by{' '}
                          {record.requester_name || 'Requester'}
                          {record.submitted_at
                            ? ` · ${new Date(record.submitted_at).toLocaleString()}`
                            : ''}
                        </p>
                      </div>
                    </div>
                    <strong className="text-sm">{money.format(amount)}</strong>
                  </div>

                  <div className="mt-3 rounded-lg border border-line bg-surface/50 p-3">
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[10px]">
                      <strong className="text-content">
                        Department budget
                        {budget?.financial_year?.name ? ` · ${budget.financial_year.name}` : ''}
                      </strong>
                      <span className="text-muted">
                        {budget?.has_budget
                          ? `${money.format(Number(budget.available))} available before request`
                          : 'Budget unavailable'}
                      </span>
                    </div>
                    {budget?.has_budget ? (
                      <p className="mb-0 text-[10px] text-muted">
                        Allocated {money.format(Number(budget.allocated))} · Request{' '}
                        {money.format(Number(budget.request_total))} · Balance after request{' '}
                        {money.format(Number(budget.available_after_request))}
                      </p>
                    ) : (
                      <p className="mb-0 text-[10px] text-rose-800">
                        {budget
                          ? 'No department allocation exists for this request’s financial year.'
                          : 'The request budget details could not be loaded.'}
                      </p>
                    )}
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-[10px]">
                      {validation ? (
                        <span
                          className={`rounded-full px-2 py-1 font-semibold ${validation.is_sufficient ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-100 text-rose-800'}`}
                        >
                          {validation.is_sufficient ? 'Funds sufficient' : 'Insufficient funds'}
                        </span>
                      ) : (
                        <span className="rounded-full bg-amber-50 px-2 py-1 font-semibold text-amber-900">
                          Validation required
                        </span>
                      )}
                      {validation?.available_amount != null && (
                        <span className="text-muted">
                          Available at check: {money.format(Number(validation.available_amount))}
                        </span>
                      )}
                      {validation && <span className="text-muted">{validation.message}</span>}
                    </div>
                  </div>

                  {rowError[record.id] && (
                    <p
                      role="alert"
                      className="mt-3 rounded-md border border-rose-300 bg-rose-50 px-3 py-2 text-xs text-rose-800"
                    >
                      {rowError[record.id]}
                    </p>
                  )}

                  {actionable && (
                    <div className="mt-3 grid gap-2">
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={!record.can_validate_budget || isSaving}
                          onClick={() => void validateBudget(record)}
                          className="inline-flex items-center gap-1 rounded-md border border-line bg-panel px-3 py-1.5 text-[10px] font-semibold disabled:opacity-50"
                        >
                          {isSaving && record.can_validate_budget
                            ? 'Checking…'
                            : validation?.is_sufficient
                              ? 'Recheck funds'
                              : 'Validate funds'}
                        </button>
                        <button
                          type="button"
                          disabled={!validation?.is_sufficient || isSaving}
                          onClick={() => void decide(record, 'approve')}
                          className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-3 py-1.5 text-[10px] font-semibold text-white disabled:opacity-40"
                        >
                          <LuCheck size={12} />
                          Approve
                        </button>
                      </div>
                      <label className="grid gap-1 text-[10px] font-medium text-muted">
                        Reason for rejection
                        <textarea
                          value={reasons[record.id] ?? ''}
                          onChange={(event) =>
                            setReasons((current) => ({
                              ...current,
                              [record.id]: event.target.value,
                            }))
                          }
                          className="w-full rounded-md border border-line bg-panel px-3 py-2 text-xs text-content"
                          rows={2}
                          placeholder="Required to reject or return this request"
                        />
                      </label>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={!reasons[record.id]?.trim() || isSaving}
                          onClick={() => void decide(record, 'reject')}
                          className="rounded-md border border-rose-300 bg-panel px-3 py-1.5 text-[10px] font-semibold text-rose-800 disabled:opacity-40"
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
            {!filtered.length && (
              <p className="p-8 text-center text-xs text-muted">
                {loadError
                  ? 'Finance requests could not be loaded.'
                  : 'No requests match this view.'}
              </p>
            )}
          </div>
        )}
      </section>
      <p className="m-0 text-[10px] text-muted">
        Budget availability is checked against the department allocation for the request’s
        submission year.
      </p>
    </DashboardPageLayout>
  );
}

function Metric({
  label,
  value,
  note,
  icon,
}: {
  label: string;
  value: string;
  note: string;
  icon: ReactNode;
}) {
  return (
    <article className="executive-kpi rounded-xl border border-line bg-panel p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="workspace-metric-label m-0 text-xs font-semibold uppercase tracking-wide text-muted">
            {label}
          </p>
          <p className="workspace-metric-value mb-0 mt-2 text-xl font-bold tracking-tight">
            {value}
          </p>
        </div>
        <span className="rounded-lg bg-emerald-50 p-2.5 text-emerald-700">{icon}</span>
      </div>
      <p className="workspace-metric-note mb-0 mt-3 text-xs text-muted">{note}</p>
    </article>
  );
}
