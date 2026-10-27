import { useEffect, useMemo, useState } from 'react';
import {
  LuCheck,
  LuFileText,
  LuRefreshCw,
  LuSearch,
  LuTriangleAlert,
  LuWallet,
} from 'react-icons/lu';
import { budgetsApi, type DepartmentBudgetSnapshot } from '../api/budgets/budgets.ts';
import { requisitionsApi, type RequisitionRecord } from '../api/requisitions/requisitions.ts';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';

type RequestFilter = 'Pending' | 'Approved' | 'Rejected' | 'All';
type Decision = 'approve' | 'reject' | 'return';

const money = new Intl.NumberFormat('en-UG', {
  style: 'currency',
  currency: 'UGX',
  maximumFractionDigits: 0,
});

const sampleApprovals: RequisitionRecord[] = [
  {
    id: 2418,
    requester: 1,
    requester_name: 'Grace N.',
    title: 'Clinical supplies',
    campus: 'Main campus',
    cost_centre: 'CLN-204',
    category: 'Medical supplies',
    justification: 'Restock the clinical skills laboratory before the next training block.',
    required_date: '2026-11-15',
    comments: '',
    department: 1,
    department_name: 'Clinical services',
    request_type: 'goods',
    request_type_display: 'Goods',
    status: 'SUBMITTED',
    status_display: 'Pending budget approval',
    can_review: true,
    can_edit: false,
    is_emergency: false,
    emergency_justification: '',
    current_level: 1,
    current_level_name: 'Budget Holder',
    workflow_route: 1,
    workflow_route_name: 'Standard goods approval',
    items: [
      {
        id: 1,
        catalogue_item: null,
        catalogue_item_name: 'Clinical supplies',
        custom_name: '',
        custom_details: '',
        quantity: 1,
        unit: 'lot',
        unit_price: 12_400_000,
        notes: '',
      },
    ],
    technical_specifications: '',
    submitted_at: '2026-10-26T09:30:00Z',
    created_at: '2026-10-25T15:00:00Z',
    updated_at: '2026-10-26T09:30:00Z',
  },
  {
    id: 2415,
    requester: 2,
    requester_name: 'David Okello',
    title: 'Emergency request',
    campus: 'East campus',
    cost_centre: 'ICT-110',
    category: 'ICT equipment',
    justification: 'Replace failed network equipment to restore campus services.',
    required_date: '2026-11-05',
    comments: '',
    department: 2,
    department_name: 'IT services',
    request_type: 'goods',
    request_type_display: 'Goods',
    status: 'SUBMITTED',
    status_display: 'Pending budget approval',
    can_review: true,
    can_edit: false,
    is_emergency: true,
    emergency_justification: 'Network service is currently unavailable in two buildings.',
    current_level: 1,
    current_level_name: 'Budget Holder',
    workflow_route: 2,
    workflow_route_name: 'Emergency goods approval',
    items: [
      {
        id: 2,
        catalogue_item: null,
        catalogue_item_name: 'Network equipment',
        custom_name: '',
        custom_details: '',
        quantity: 1,
        unit: 'lot',
        unit_price: 8_900_000,
        notes: '',
      },
    ],
    technical_specifications: '',
    submitted_at: '2026-10-25T08:15:00Z',
    created_at: '2026-10-24T14:00:00Z',
    updated_at: '2026-10-25T08:15:00Z',
  },
];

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

function requestDate(record: RequisitionRecord) {
  const value = record.submitted_at || record.created_at;
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  const hours = Math.max(0, Math.floor((Date.now() - date.getTime()) / 3_600_000));
  return hours < 24 ? `${hours}h ago` : `${Math.floor(hours / 24)}d ago`;
}

function statusCounts(records: RequisitionRecord[]) {
  return {
    pending: records.filter((record) => record.status === 'SUBMITTED' && record.can_review).length,
    approved: records.filter((record) => record.status === 'APPROVED').length,
    rejected: records.filter((record) => record.status === 'REJECTED').length,
  };
}

function useBudgetSnapshot(revision: number) {
  const [budget, setBudget] = useState<DepartmentBudgetSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    void budgetsApi
      .getDepartmentBudget(controller.signal)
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
  }, [revision]);

  return { budget, budgetLoading: loading, budgetError: error };
}

export function BudgetApprovalPage() {
  const [records, setRecords] = useState<RequisitionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [previewData, setPreviewData] = useState(false);
  const [filter, setFilter] = useState<RequestFilter>('Pending');
  const [search, setSearch] = useState('');
  const [oldestFirst, setOldestFirst] = useState(true);
  const [revision, setRevision] = useState(0);
  const [savingId, setSavingId] = useState<number | null>(null);
  const [noteForId, setNoteForId] = useState<number | null>(null);
  const [decisionNotes, setDecisionNotes] = useState<Record<number, string>>({});
  const [actionError, setActionError] = useState('');
  const [notice, setNotice] = useState('');
  const [sessionApproved, setSessionApproved] = useState(() => {
    try {
      const saved: unknown = JSON.parse(
        window.sessionStorage.getItem('greenhill.budget-holder.approvals-completed') ?? '[]',
      );
      return Array.isArray(saved) ? saved.length : 0;
    } catch {
      return 0;
    }
  });
  const { budget, budgetLoading, budgetError } = useBudgetSnapshot(revision);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    setPreviewData(false);
    void requisitionsApi
      .list(controller.signal)
      .then((items) => {
        if (!controller.signal.aborted) setRecords(items);
      })
      .catch((reason: unknown) => {
        if (controller.signal.aborted) return;
        if (import.meta.env.DEV) {
          setRecords(sampleApprovals);
          setPreviewData(true);
        } else {
          setError(reason instanceof Error ? reason.message : 'Procurement requests could not be loaded.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [revision]);

  const counts = useMemo(() => statusCounts(records), [records]);
  const pending = useMemo(
    () => records.filter((record) => record.status === 'SUBMITTED' && record.can_review),
    [records],
  );
  const approved = useMemo(
    () => records.filter((record) => record.status === 'APPROVED'),
    [records],
  );
  const rejected = useMemo(
    () => records.filter((record) => record.status === 'REJECTED'),
    [records],
  );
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

  const displayed = useMemo(() => {
    const base = filter === 'Pending' ? pending : filter === 'Approved' ? approved : filter === 'Rejected' ? rejected : records;
    const query = search.trim().toLocaleLowerCase();
    const matches = base.filter((record) =>
      [requestReference(record.id), record.title, record.requester_name, record.department_name, record.cost_centre]
        .filter(Boolean)
        .join(' ')
        .toLocaleLowerCase()
        .includes(query),
    );
    return matches.sort((left, right) => {
      const leftDate = new Date(left.submitted_at || left.created_at).getTime();
      const rightDate = new Date(right.submitted_at || right.created_at).getTime();
      return oldestFirst ? leftDate - rightDate : rightDate - leftDate;
    });
  }, [approved, filter, oldestFirst, pending, records, rejected, search]);

  const distributionTotal = counts.pending + counts.approved + counts.rejected;
  const pendingShare = distributionTotal ? (counts.pending / distributionTotal) * 100 : 0;
  const approvedShare = distributionTotal ? (counts.approved / distributionTotal) * 100 : 0;
  const sessionRemaining = counts.pending;
  const sessionTotal = sessionApproved + sessionRemaining;
  const sessionPercent = sessionTotal ? Math.round((sessionApproved / sessionTotal) * 100) : 0;

  function budgetAfter(record: RequisitionRecord) {
    if (!budget || budget.allocation == null) return null;
    const otherCommitments = budget.commitments
      .filter((commitment) => commitment.id !== record.id)
      .reduce((total, commitment) => total + Number(commitment.amount || 0), 0);
    return budget.allocation - otherCommitments - requestAmount(record);
  }

  function canApprove(record: RequisitionRecord) {
    const after = budgetAfter(record);
    return Boolean(
      !previewData &&
        record.status === 'SUBMITTED' &&
        record.can_review &&
        amountIsComplete(record) &&
        !budgetLoading &&
        !budgetError &&
        after !== null &&
        after >= 0,
    );
  }

  async function decide(record: RequisitionRecord, decision: Decision) {
    const reason = decisionNotes[record.id]?.trim() ?? '';
    if ((decision === 'reject' || decision === 'return') && !reason) {
      setNoteForId(record.id);
      setActionError('Add a reason before returning or rejecting this request.');
      return;
    }
    if (previewData) return;
    if (decision === 'approve' && !canApprove(record)) return;
    setSavingId(record.id);
    setActionError('');
    setNotice('');
    try {
      const updated =
        decision === 'approve'
          ? await requisitionsApi.approve(record.id)
          : decision === 'reject'
            ? await requisitionsApi.reject(record.id, reason)
            : await requisitionsApi.returnForRevision(record.id, reason);
      setRecords((current) => current.map((item) => item.id === updated.id ? updated : item));
      if (decision === 'approve') {
        setSessionApproved((count) => {
          const next = count + 1;
          try {
            const saved: unknown = JSON.parse(
              window.sessionStorage.getItem('greenhill.budget-holder.approvals-completed') ?? '[]',
            );
            const completed = Array.isArray(saved) ? saved as number[] : [];
            if (!completed.includes(updated.id)) {
              window.sessionStorage.setItem(
                'greenhill.budget-holder.approvals-completed',
                JSON.stringify([...completed, updated.id]),
              );
            }
          } catch {
            // The server decision remains the source of truth if browser storage is unavailable.
          }
          return next;
        });
      }
      setDecisionNotes((current) => ({ ...current, [record.id]: '' }));
      setNoteForId(null);
      setNotice(
        decision === 'approve'
          ? `${requestReference(record.id)} approved and sent to the next workflow stage.`
          : decision === 'reject'
            ? `${requestReference(record.id)} rejected and returned to the requester.`
            : `${requestReference(record.id)} returned to the requester for changes.`,
      );
      window.dispatchEvent(
        new CustomEvent('greenhill:records-changed', { detail: { path: '/api/requisitions/' } }),
      );
      setRevision((value) => value + 1);
    } catch (reason: unknown) {
      setActionError(reason instanceof Error ? reason.message : 'The decision could not be saved.');
    } finally {
      setSavingId(null);
    }
  }

  const tabs: { key: RequestFilter; count: number }[] = [
    { key: 'Pending', count: counts.pending },
    { key: 'Approved', count: counts.approved },
    { key: 'Rejected', count: counts.rejected },
    { key: 'All', count: records.length },
  ];

  return (
    <DashboardPageLayout
      eyebrow="Home / Approval queue"
      title="Pending budget approvals"
      description="Open a request and inspect the amount, budget line and attachments before deciding."
      className="budget-approval-page"
      controls={
        <button
          type="button"
          className="secondary-button inline-flex items-center gap-2"
          onClick={() => setOldestFirst((value) => !value)}
        >
          Review {oldestFirst ? 'oldest' : 'newest'} first
        </button>
      }
    >
      {(error || actionError) && (
        <div role="alert" className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
          {error || actionError}
        </div>
      )}
      {previewData && (
        <div role="status" className="rounded-md border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-900">
          Preview sample requests are shown. Live decisions require connected request and budget data.
        </div>
      )}
      {notice && <div role="status" className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">{notice}</div>}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Approval status">
          {tabs.map(({ key, count }) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={filter === key}
              className={`rounded-md border px-3 py-1.5 text-xs font-semibold ${filter === key ? 'border-emerald-900 bg-emerald-900 text-white' : 'border-line bg-panel text-content hover:bg-surface'}`}
              onClick={() => setFilter(key)}
            >
              {key} ({count})
            </button>
          ))}
        </div>
        <button
          type="button"
          className="secondary-button inline-flex items-center gap-2"
          disabled={loading || budgetLoading}
          onClick={() => setRevision((value) => value + 1)}
        >
          <LuRefreshCw size={13} aria-hidden="true" /> Refresh
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 xl:grid-cols-[minmax(230px,0.8fr)_minmax(280px,1.1fr)_minmax(230px,0.9fr)]">
        <section className="budget-approval-summary-card rounded-xl border border-line bg-panel p-4">
          <h2 className="mb-3 text-xs font-semibold">Approval status</h2>
          <div className="flex items-center justify-center gap-4">
            <div
              className="budget-approval-donut grid size-24 shrink-0 place-items-center rounded-full"
              style={{
                background: `conic-gradient(#9a72dd 0 ${pendingShare}%, #eb8e6b ${pendingShare}% ${pendingShare + approvedShare}%, #b8becb ${pendingShare + approvedShare}% 100%)`,
              }}
              role="img"
              aria-label={`${Math.round(pendingShare)}% pending`}
            >
              <span className="grid size-[58px] place-items-center rounded-full bg-panel text-base font-bold">
                {Math.round(pendingShare)}%
              </span>
            </div>
            <ul className="m-0 grid list-none gap-2 p-0 text-xs">
              <li className="flex items-center justify-between gap-4"><span><i className="mr-2 inline-block size-2 rounded-full bg-violet-400" />Pending</span><strong>{counts.pending}</strong></li>
              <li className="flex items-center justify-between gap-4"><span><i className="mr-2 inline-block size-2 rounded-full bg-orange-400" />Approved</span><strong>{counts.approved}</strong></li>
              <li className="flex items-center justify-between gap-4"><span><i className="mr-2 inline-block size-2 rounded-full bg-slate-400" />Rejected</span><strong>{counts.rejected}</strong></li>
            </ul>
          </div>
          <p className="mb-0 mt-3 text-[10px] text-muted">{counts.pending} require your action</p>
        </section>

        <section className="budget-approval-summary-card rounded-xl border border-line bg-panel p-4">
          <h2 className="mb-2 text-xs font-semibold">Pending value</h2>
          <p className="m-0 text-xl font-bold">{pendingValueIsComplete ? money.format(pendingValue) : 'Pending pricing'}</p>
          <div className="mt-4 flex h-2 overflow-hidden rounded-full bg-surface" aria-label="Pending value by department">
            {departmentShares.map((department) => (
              <span key={department.name} style={{ width: `${department.share}%`, backgroundColor: department.color }} title={`${department.name}: ${money.format(department.amount)}`} />
            ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[10px] text-muted">
            {departmentShares.slice(0, 3).map((department) => (
              <span key={department.name}><i className="mr-1.5 inline-block size-2 rounded-full" style={{ backgroundColor: department.color }} />{department.name} {Math.round(department.share)}%</span>
            ))}
            {!departmentShares.length && <span>Department values appear when requests are available.</span>}
          </div>
          <p className="mb-0 mt-2 text-[10px] text-muted">{counts.pending} pending requests across {departmentShares.length} departments</p>
        </section>

        <section className="budget-approval-summary-card rounded-xl border border-line bg-panel p-4">
          <h2 className="mb-2 text-xs font-semibold">This session</h2>
          <p className="m-0 text-[10px] text-muted">Approved <span className="float-right">Remaining</span></p>
          <div className="mt-2 flex items-center justify-center gap-3">
            <div
              className="budget-approval-session-gauge grid size-24 place-items-center rounded-full"
              style={{ background: `conic-gradient(#526454 0 ${sessionPercent}%, #e6e8e5 ${sessionPercent}% 100%)` }}
              role="img"
              aria-label={`${sessionPercent}% completed this session`}
            >
              <span className="grid size-[68px] place-items-center rounded-full bg-panel text-center"><strong className="text-sm">{sessionPercent}%</strong></span>
            </div>
            <div className="grid gap-1 text-[10px] text-muted"><span>{sessionApproved} approved</span><span>{sessionRemaining} remaining</span><span>{sessionTotal} assigned</span></div>
          </div>
        </section>
      </div>

      {(budgetError || (budget && budget.allocation === null)) && (
        <div className="budget-approval-warning flex items-start gap-2 rounded-md border px-3 py-2 text-xs" role="status">
          <LuTriangleAlert className="mt-0.5 shrink-0" size={14} aria-hidden="true" />
          <span>{budgetError || budget?.allocationUnavailableReason || 'A live budget balance is needed before a request can be approved.'}</span>
        </div>
      )}

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <label className="flex h-9 min-w-0 items-center gap-2 rounded-md border border-line bg-panel px-3 text-muted sm:max-w-md sm:flex-1">
          <LuSearch size={14} aria-hidden="true" />
          <span className="sr-only">Search requests by name or ID</span>
          <input className="min-w-0 flex-1 border-0 bg-transparent text-xs text-content outline-none" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by name, request ID, department…" />
        </label>
        <button type="button" className="text-xs font-medium text-muted hover:text-content" onClick={() => setSearch('')}>Select all visible · {displayed.length}</button>
      </div>

      {loading ? (
        <p className="py-10 text-center text-sm text-muted" role="status">Loading approval queue…</p>
      ) : displayed.length ? (
        <div className="grid gap-3">
          {displayed.map((record) => {
            const amount = requestAmount(record);
            const priced = amountIsComplete(record);
            const after = budgetAfter(record);
            const approvedRecord = record.status === 'APPROVED';
            const rejectedRecord = record.status === 'REJECTED';
            const waitingDecision = record.status === 'SUBMITTED' && record.can_review;
            const decisionNote = decisionNotes[record.id] ?? '';
            return (
              <article key={record.id} className="budget-approval-request-card rounded-xl border border-line bg-panel p-3 sm:p-4">
                <header className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-2.5">
                    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-surface text-[10px] font-bold text-muted">BH</span>
                    <div className="min-w-0">
                      <h2 className="m-0 truncate text-sm font-semibold">{record.title || 'Purchase request'} <span className="font-normal text-muted">• {requestReference(record.id)}</span></h2>
                      <p className="mb-0 mt-1 text-[10px] text-muted">Requester · {record.requester_name || 'Unknown'} · {record.department_name || 'Department not set'}</p>
                      {record.is_emergency && <span className="mt-1 inline-flex rounded-full bg-orange-100 px-2 py-0.5 text-[9px] font-semibold text-orange-800">Priority review</span>}
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="m-0 text-base font-bold">{priced ? money.format(amount) : 'Price pending'}</p>
                    <p className="mb-0 mt-0.5 text-[9px] text-muted">{requestReference(record.id)} · Submitted {requestDate(record)}</p>
                    <p className="mb-0 text-[9px] text-muted">{approvedRecord ? 'Approved' : rejectedRecord ? 'Rejected' : 'Waiting for your decision'}</p>
                  </div>
                </header>

                <div className="budget-approval-workflow mt-3 grid grid-cols-4 items-center gap-1 rounded-md bg-surface px-2 py-2 text-[9px]">
                  {['Budget holder', 'Finance', 'CFO', 'Final decision'].map((stage, index) => {
                    const active = !approvedRecord && !rejectedRecord && index === 0;
                    const done = approvedRecord || index < 0;
                    return <span key={stage} className={`truncate rounded-full px-2 py-1 text-center ${done ? 'bg-emerald-100 text-emerald-800' : active ? 'bg-amber-100 font-semibold text-amber-900' : 'text-muted'}`}>
                      {done ? '✓ ' : active ? '• ' : ''}{stage}
                    </span>;
                  })}
                </div>

                <div className="mt-2 rounded-md border border-line/70 px-3 py-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[9px]">
                    <span className="inline-flex items-center gap-1.5 font-semibold"><LuWallet size={12} className="text-accent" />Budget impact</span>
                    <span className="text-muted">{after == null ? 'Budget balance unavailable' : `Remaining after request · ${money.format(after)}`}</span>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface">
                    <span className={`block h-full rounded-full ${after == null ? 'w-1/3 bg-slate-400' : after < 0 ? 'w-full bg-rose-500' : 'w-3/4 bg-emerald-600'}`} />
                  </div>
                </div>

                {waitingDecision && !previewData && noteForId === record.id && (
                  <label className="mt-2 flex flex-col gap-1 text-[10px] font-medium text-muted">
                    <span>Reason for returning or rejecting this request</span>
                    <textarea className="w-full rounded-md border border-line bg-surface px-3 py-2 text-xs text-content" rows={2} value={decisionNote} onChange={(event) => setDecisionNotes((current) => ({ ...current, [record.id]: event.target.value }))} placeholder="Enter a short decision reason" />
                  </label>
                )}

                <footer className="mt-2 flex flex-wrap gap-2">
                  {waitingDecision ? (
                    <>
                      <button type="button" className="primary-button inline-flex items-center gap-1.5 !px-3 !py-1.5" disabled={!canApprove(record) || savingId === record.id} onClick={() => void decide(record, 'approve')} title={previewData ? 'Live requests and budget allocation are required.' : after == null ? 'A live budget balance is required before approval.' : after < 0 ? 'This request exceeds the available budget.' : undefined}><LuCheck size={12} aria-hidden="true" />Approve</button>
                      <button type="button" className="secondary-button !px-3 !py-1.5" disabled={previewData || savingId === record.id} onClick={() => { setNoteForId(noteForId === record.id ? null : record.id); setActionError(''); }}>Reject</button>
                      <button type="button" className="secondary-button !px-3 !py-1.5" disabled={previewData || savingId === record.id} onClick={() => { setNoteForId(noteForId === record.id ? null : record.id); setActionError(''); }}>Request changes</button>
                      {noteForId === record.id && !previewData && <button type="button" className="secondary-button !px-3 !py-1.5" disabled={!decisionNote.trim() || savingId === record.id} onClick={() => void decide(record, 'return')}>Send back with reason</button>}
                    </>
                  ) : <span className="rounded-full bg-surface px-2.5 py-1 text-[9px] font-semibold text-muted">{record.status_display || record.status}</span>}
                  {previewData && waitingDecision && <span className="self-center text-[9px] text-muted">Preview only · decisions disabled</span>}
                </footer>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="rounded-xl border border-line bg-panel px-4 py-12 text-center">
          <span className="mx-auto mb-3 grid size-10 place-items-center rounded-full bg-surface text-muted"><LuFileText size={18} /></span>
          <p className="m-0 text-sm font-semibold">No {filter.toLocaleLowerCase()} requests</p>
          <p className="mb-0 mt-1 text-xs text-muted">Requests assigned to your budget approval queue will appear here.</p>
        </div>
      )}
    </DashboardPageLayout>
  );
}
