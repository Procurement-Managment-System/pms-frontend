import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import {
  LuArrowDownUp,
  LuCheck,
  LuChevronRight,
  LuClock3,
  LuFileText,
  LuSearch,
  LuSlidersHorizontal,
  LuX,
} from 'react-icons/lu';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import '../styles/financeApprovalQueue.css';

type QueueStatus = 'Pending' | 'Approved' | 'Rejected' | 'Returned';
type Approval = {
  id: string;
  title: string;
  code: string;
  department: string;
  requester: string;
  submitted: string;
  amount: number;
  budget: string;
  budgetUsed: number;
  status: QueueStatus;
  flags: string[];
};

const initialApprovals: Approval[] = [
  { id: '1', title: 'Clinical supplies', code: 'REQ-2026-0148', department: 'Clinical services', requester: 'N. Akello', submitted: 'Today, 09:12', amount: 12_400_000, budget: 'Medical supplies', budgetUsed: 72, status: 'Pending', flags: ['Budget available', 'Within policy', 'PO required'], },
  { id: '2', title: 'IT services', code: 'REQ-2026-0145', department: 'Information technology', requester: 'J. Kato', submitted: 'Today, 08:46', amount: 8_900_000, budget: 'IT operations', budgetUsed: 86, status: 'Pending', flags: ['Budget available', 'Review vendor', 'PO required'], },
  { id: '3', title: 'Laboratory equipment', code: 'REQ-2026-0142', department: 'Science department', requester: 'P. Namusoke', submitted: 'Yesterday, 16:30', amount: 6_750_000, budget: 'Laboratory equipment', budgetUsed: 64, status: 'Pending', flags: ['Budget available', 'Within policy'], },
];
const money = new Intl.NumberFormat('en-UG', { style: 'currency', currency: 'UGX', maximumFractionDigits: 0 });

export function FinanceApprovalQueuePage() {
  const [approvals, setApprovals] = useState(initialApprovals);
  const [statusFilter, setStatusFilter] = useState<QueueStatus | 'All'>('Pending');
  const [search, setSearch] = useState('');
  const [notice, setNotice] = useState('');
  const pending = approvals.filter((item) => item.status === 'Pending');
  const filtered = useMemo(() => approvals.filter((item) =>
    (statusFilter === 'All' || item.status === statusFilter) &&
    `${item.title} ${item.code} ${item.department} ${item.requester}`.toLowerCase().includes(search.toLowerCase()),
  ), [approvals, search, statusFilter]);
  const pendingValue = pending.reduce((sum, item) => sum + item.amount, 0);
  const decide = (id: string, status: QueueStatus) => {
    const title = approvals.find((item) => item.id === id)?.title;
    setApprovals((items) => items.map((item) => item.id === id ? { ...item, status } : item));
    setNotice(`${title} marked ${status.toLowerCase()} in this preview.`);
  };

  return (
    <DashboardPageLayout
      eyebrow="Finance / Approval queue"
      title="Open pending approvals"
      description="Review submitted requests, check budget availability and record your next action."
      className="finance-dashboard"
      controls={<>
        <label className="executive-search !h-9 !w-48 !justify-self-auto"><LuSearch size={15} aria-hidden="true" /><input aria-label="Search approvals" placeholder="Search by title or ID" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
        <button type="button" className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-panel px-3 text-xs font-semibold" onClick={() => setStatusFilter(statusFilter === 'Pending' ? 'All' : 'Pending')}><LuSlidersHorizontal size={14} />{statusFilter === 'Pending' ? 'Pending only' : 'All requests'}</button>
      </>}
    >
      {notice && <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">{notice}</div>}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Metric label="Pending approvals" value={String(pending.length)} note="Awaiting finance review" icon={<LuClock3 />} />
        <Metric label="Pending value" value={money.format(pendingValue)} note="Across open requests" icon={<LuFileText />} />
        <Metric label="Approved this month" value="28" note="UGX 186.4M total value" icon={<LuCheck />} />
        <article className="executive-kpi rounded-xl border border-line bg-panel p-4">
          <div className="flex items-start justify-between"><div><p className="workspace-metric-label m-0 text-xs font-semibold uppercase tracking-wide text-muted">This session</p><p className="workspace-metric-value mb-0 mt-2 text-2xl font-bold">42%</p></div><div className="flex h-12 w-12 items-center justify-center rounded-full border-[5px] border-emerald-100 border-t-emerald-600 text-[9px] font-bold text-emerald-700">42%</div></div>
          <p className="workspace-metric-note mb-0 mt-3 text-xs text-muted">5 of 12 reviews completed</p>
        </article>
      </div>
      <section className="executive-panel finance-approval-queue overflow-hidden rounded-xl border border-line bg-panel">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
          <div><h2 className="m-0 text-sm font-bold">Approval queue</h2><p className="mb-0 mt-1 text-xs text-muted">Requests requiring finance review</p></div>
          <div className="flex gap-1 rounded-lg bg-surface p-1" aria-label="Filter by status">
            {(['Pending', 'Approved', 'Rejected', 'All'] as const).map((status) => <button key={status} type="button" onClick={() => setStatusFilter(status)} className={`rounded-md px-2.5 py-1.5 text-[11px] font-semibold ${statusFilter === status ? 'bg-panel text-content shadow-sm' : 'text-muted'}`}>{status === 'Pending' ? 'Pending' : status} {status === 'Pending' && <span className="ml-1 rounded-full bg-emerald-100 px-1.5 text-emerald-800">{pending.length}</span>}</button>)}
          </div>
        </div>
        <div className="flex items-center justify-between border-b border-line bg-surface/60 px-4 py-2 text-[10px] text-muted"><span>{filtered.length} request{filtered.length === 1 ? '' : 's'} · Sorted by submission date</span><button type="button" className="inline-flex items-center gap-1 font-semibold" onClick={() => setApprovals((items) => [...items].reverse())}><LuArrowDownUp size={12} />Newest first</button></div>
        <div className="divide-y divide-line">
          {filtered.map((item) => <article key={item.id} className="finance-approval-item p-4">
            <div className="finance-approval-item-header flex flex-wrap items-start justify-between gap-3">
              <div className="flex min-w-0 items-start gap-3"><span className="rounded-lg bg-surface p-2 text-muted"><LuFileText size={17} /></span><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="m-0 text-sm font-bold">Request review · {item.title}</h3><span className="rounded-full bg-amber-50 px-2 py-0.5 text-[9px] font-bold text-amber-800">{item.status}</span></div><p className="mb-0 mt-1 text-[11px] text-muted">{item.code} <span className="mx-1">·</span> {item.department} <span className="mx-1">·</span> Requested by {item.requester} <span className="mx-1">·</span> {item.submitted}</p></div></div>
              <strong className="text-sm">{money.format(item.amount)}</strong>
            </div>
            <div className="mt-3 rounded-lg border border-line bg-surface/50 p-3">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[10px]"><strong className="text-content">Budget exception · {item.budget}</strong><span className="text-muted">UGX 25.0M available</span></div>
              <div className="flex flex-wrap gap-2">{item.flags.map((flag) => <span key={flag} className={`rounded-full px-2 py-1 text-[9px] font-semibold ${flag.includes('available') ? 'bg-emerald-50 text-emerald-800' : flag.includes('Review') ? 'bg-orange-50 text-orange-800' : 'bg-slate-100 text-slate-700'}`}>{flag}</span>)}</div>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-200"><div className="h-full rounded-full bg-emerald-600" style={{ width: `${item.budgetUsed}%` }} /></div>
              <p className="mb-0 mt-1 text-right text-[9px] text-muted">{item.budgetUsed}% budget used</p>
            </div>
            <div className="finance-approval-item-footer mt-3 flex flex-wrap items-center justify-between gap-2"><button type="button" className="inline-flex items-center gap-1 text-[10px] font-semibold text-muted hover:text-content" onClick={() => setNotice(`${item.code} details are shown in this approval preview.`)}>View request details <LuChevronRight size={12} /></button><div className="flex flex-wrap gap-2"><button type="button" disabled={item.status !== 'Pending'} onClick={() => decide(item.id, 'Approved')} className="inline-flex items-center gap-1 rounded-md bg-accent px-3 py-1.5 text-[10px] font-semibold text-white hover:brightness-110 disabled:opacity-40"><LuCheck size={12} />Approve</button><button type="button" disabled={item.status !== 'Pending'} onClick={() => decide(item.id, 'Rejected')} className="inline-flex items-center gap-1 rounded-md border border-line bg-panel px-3 py-1.5 text-[10px] font-semibold disabled:opacity-40"><LuX size={12} />Reject</button><button type="button" disabled={item.status !== 'Pending'} onClick={() => decide(item.id, 'Returned')} className="rounded-md border border-line bg-panel px-3 py-1.5 text-[10px] font-semibold disabled:opacity-40">Request changes</button></div></div>
          </article>)}
          {!filtered.length && <p className="p-8 text-center text-xs text-muted">No approvals match this view.</p>}
        </div>
      </section>
      <p className="m-0 text-[10px] text-muted">Preview data only. Decisions are kept in this page session and are not submitted to a server.</p>
    </DashboardPageLayout>
  );
}

function Metric({ label, value, note, icon }: { label: string; value: string; note: string; icon: ReactNode }) {
  return <article className="executive-kpi rounded-xl border border-line bg-panel p-4"><div className="flex items-start justify-between gap-3"><div><p className="workspace-metric-label m-0 text-xs font-semibold uppercase tracking-wide text-muted">{label}</p><p className="workspace-metric-value mb-0 mt-2 text-xl font-bold tracking-tight">{value}</p></div><span className="rounded-lg bg-emerald-50 p-2.5 text-emerald-700">{icon}</span></div><p className="workspace-metric-note mb-0 mt-3 text-xs text-muted">{note}</p></article>;
}
