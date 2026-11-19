import { useEffect, useMemo, useState } from 'react';
import { LuTriangle, LuClock3, LuDownload, LuFileText, LuSearch, LuX } from 'react-icons/lu';
import { requisitionsApi, type RequisitionRecord } from '../api/requisitions/requisitions.ts';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import { formatAmount, formatDate, formatMoney } from '../lib/format/index.ts';
import { DataTable } from '../components/data/index.ts';

type ReviewLane = 'Verification queue' | 'Finance review';
type Row = { record: RequisitionRecord; ref: string; name: string; amount: number; lane: ReviewLane; budgetLabel: string; exception: boolean };
type Tab = 'All' | ReviewLane;
const tabs: Tab[] = ['All', 'Verification queue', 'Finance review'];
function rowFor(record: RequisitionRecord): Row {
  const amount = Number(record.estimated_total ?? record.items.reduce((sum, item) => sum + Number(item.line_total ?? Number(item.estimated_unit_cost ?? item.unit_price ?? 0) * item.quantity), 0));
  const budget = record.department_budget;
  const overBudget = Boolean(budget?.exceeds_available);
  const blockedQuotation = record.sourcing_status === 'REJECTED';
  const shortage = Math.max(0, Number(budget?.request_total ?? amount) - Number(budget?.available ?? 0));
  const lane: ReviewLane = /verification/i.test(record.current_level_name ?? '') ? 'Verification queue' : 'Finance review';
  return { record, ref: `REQ-${String(record.id).padStart(4, '0')}`, name: record.title || record.items.map((item) => item.item_name || item.custom_name || item.catalogue_item_name).filter(Boolean).join(', ') || 'Purchase request', amount: Number.isFinite(amount) ? amount : 0, lane, budgetLabel: blockedQuotation ? 'Quotation blocked' : !budget?.has_budget ? 'Budget check unavailable' : overBudget ? `Over by ${formatMoney(shortage)}` : 'Within budget', exception: overBudget || blockedQuotation };
}

export function CfoVerificationReviewsPage() {
  const [records, setRecords] = useState<RequisitionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const [tab, setTab] = useState<Tab>('All');
  const [search, setSearch] = useState('');
  const [department, setDepartment] = useState('All departments');
  const [budgetCheck, setBudgetCheck] = useState('All budget checks');
  const [selected, setSelected] = useState<RequisitionRecord | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError('');
    void requisitionsApi.listForReview(controller.signal).then((items) => {
      if (!controller.signal.aborted) setRecords(items);
    }).catch((reason: unknown) => {
      if (!controller.signal.aborted) { setRecords([]); setError(reason instanceof Error ? reason.message : 'Verification reviews could not be loaded.'); }
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [revision]);

  const rows = useMemo(() => records.map(rowFor), [records]);
  const departments = [...new Set(rows.map((row) => row.record.department_name || '—'))].sort();
  const verificationCount = rows.filter((row) => row.lane === 'Verification queue').length;
  const financeCount = rows.filter((row) => row.lane === 'Finance review').length;
  const exceptionCount = rows.filter((row) => row.exception).length;
  const visible = rows.filter((row) => (tab === 'All' || row.lane === tab)
    && (department === 'All departments' || (row.record.department_name || '—') === department)
    && (budgetCheck === 'All budget checks' || row.budgetLabel === budgetCheck)
    && (!search.trim() || `${row.ref} ${row.name} ${row.record.department_name ?? ''} ${row.record.requester_name ?? ''}`.toLowerCase().includes(search.trim().toLowerCase())));

  function exportCsv() {
    const data = [['Request No.', 'Description', 'Department', 'Value (UGX)', 'Budget check', 'Stage', 'Updated'], ...visible.map((row) => [row.ref, row.name, row.record.department_name ?? '', row.amount, row.budgetLabel, row.record.current_level_name ?? row.record.status_display, row.record.updated_at])];
    const csv = data.map((line) => line.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a'); link.href = url; link.download = 'cfo-verification-reviews.csv'; link.click(); URL.revokeObjectURL(url);
  }

  return <DashboardPageLayout eyebrow="Home / School approvals / Verification reviews" title="Verification reviews" description="Review financial checks and quotations against the approved budget before the final decision." className="cfo-verification-reviews" controls={<div className="flex items-center gap-2"><span className="rounded-full border border-line bg-panel px-3 py-2 text-[10px] font-semibold text-muted">{records[0]?.department_budget?.financial_year?.name ?? 'Current financial year'}</span><button type="button" onClick={exportCsv} disabled={!visible.length} className="rounded-lg border border-line bg-panel px-3 py-2 text-xs font-semibold text-content hover:bg-surface disabled:opacity-50"><LuDownload className="mr-1 inline" size={14}/>Export</button></div>}>
    {error && <div role="alert" className="flex items-center justify-between gap-3 rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs text-rose-800"><span>{error}</span><button type="button" onClick={() => setRevision((value) => value + 1)} className="font-semibold underline">Retry</button></div>}
    <section className="grid gap-3 md:grid-cols-3" aria-label="Verification review summary">
      {[
        { label: 'Verification queue', value: verificationCount, detail: 'Awaiting verification', icon: LuFileText, tone: 'violet' },
        { label: 'Finance review', value: financeCount, detail: 'With Finance', icon: LuClock3, tone: 'amber' },
        { label: 'Exceptions', value: exceptionCount, detail: `${rows.filter((row) => row.record.department_budget?.exceeds_available).length} over budget, ${rows.filter((row) => row.record.sourcing_status === 'REJECTED').length} blocked quotation`, icon: LuTriangle, tone: 'red' },
      ].map((card) => <article key={card.label} className="flex min-h-[76px] items-center gap-3 rounded-xl border border-line bg-panel p-3"><span className={`grid size-9 shrink-0 place-items-center rounded-lg cfo-vr-icon cfo-vr-icon--${card.tone}`}><card.icon size={16}/></span><div><p className="mb-0 text-[10px] text-muted">{card.label}</p><strong className="block text-base leading-5">{loading ? '—' : card.value}</strong><small className="text-[9px] text-muted">{card.detail}</small></div></article>)}
    </section>
    <div className="flex flex-wrap gap-2" role="tablist" aria-label="Verification review stage">{tabs.map((item) => <button key={item} type="button" role="tab" aria-selected={tab === item} onClick={() => setTab(item)} className={`rounded-full border px-3 py-1.5 text-[10px] font-semibold ${tab === item ? 'border-accent bg-accent text-white' : 'border-line bg-panel text-content hover:border-accent hover:text-accent'}`}>{item} ({item === 'All' ? rows.length : item === 'Verification queue' ? verificationCount : financeCount})</button>)}</div>
    <DataTable
      label="Verification review requests"
      minWidthClass="min-w-212"
      rows={visible}
      rowKey={(row) => row.record.id}
      toolbar={
        <div className="grid gap-2 lg:grid-cols-[minmax(230px,1fr)_170px_180px]">
          <label className="flex min-h-9 items-center gap-2 rounded-lg border border-line bg-surface px-3 text-muted">
            <LuSearch size={14} />
            <span className="sr-only">Search requests</span>
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search requests…"
              className="min-w-0 flex-1 bg-transparent text-xs text-content outline-none"
            />
          </label>
          <label className="sr-only" htmlFor="cfo-vr-department">
            Department
          </label>
          <select
            id="cfo-vr-department"
            value={department}
            onChange={(event) => setDepartment(event.target.value)}
            className="min-h-9 rounded-lg border border-line bg-surface px-3 text-xs text-content"
          >
            <option>All departments</option>
            {departments.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
          <label className="sr-only" htmlFor="cfo-vr-budget">
            Budget check
          </label>
          <select
            id="cfo-vr-budget"
            value={budgetCheck}
            onChange={(event) => setBudgetCheck(event.target.value)}
            className="min-h-9 rounded-lg border border-line bg-surface px-3 text-xs text-content"
          >
            <option>All budget checks</option>
            {[...new Set(rows.map((row) => row.budgetLabel))].map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </div>
      }
      empty={{
        title: loading ? 'Loading verification reviews…' : 'No requests match these filters.',
      }}
      summary={`Showing ${visible.length} of ${rows.length} requests`}
      columns={[
        {
          key: 'request-no',
          header: 'Request No.',
          className: 'font-semibold',
          cell: (row) => row.ref,
        },
        {
          key: 'description',
          header: 'Description',
          className: 'max-w-40',
          cell: (row) => (
            <>
              <span className="block line-clamp-2">{row.name}</span>
              {row.record.is_emergency && (
                <span className="mt-1 inline-block rounded bg-red-100 px-1.5 py-0.5 text-[9px] font-semibold text-red-700">
                  Emergency
                </span>
              )}
            </>
          ),
        },
        { key: 'department', header: 'Department', cell: (row) => row.record.department_name || '—' },
        {
          key: 'value-ugx',
          header: 'Value (UGX)',
          align: 'end',
          className: 'font-semibold',
          cell: (row) => formatAmount(row.amount),
        },
        {
          key: 'quotations',
          header: 'Quotations',
          className: 'text-muted',
          cell: () => 'Not available',
        },
        {
          key: 'sage-budget-check',
          header: 'SAGE budget check',
          cell: (row) => (
            <span
              className={`rounded-full px-2 py-1 text-[9px] font-semibold ${row.exception ? 'bg-amber-100 text-amber-800' : row.budgetLabel === 'Within budget' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-700'}`}
            >
              {row.budgetLabel}
            </span>
          ),
        },
        {
          key: 'stage',
          header: 'Stage',
          cell: (row) => row.record.current_level_name || row.record.status_display,
        },
        {
          key: 'updated',
          header: 'Updated',
          className: 'text-muted',
          cell: (row) => formatDate(row.record.updated_at),
        },
        {
          key: 'action',
          header: 'Action',
          cell: (row) => (
            <button
              type="button"
              onClick={() => setSelected(row.record)}
              className="rounded-md border border-accent px-2.5 py-1.5 text-[10px] font-semibold text-accent hover:bg-accent hover:text-white"
            >
              Review
            </button>
          ),
        },
      ]}
    />
    {selected && <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/45 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelected(null); }}><section role="dialog" aria-modal="true" aria-labelledby="cfo-vr-detail-title" className="w-full max-w-xl rounded-xl border border-line bg-panel p-5 shadow-xl"><header className="flex items-start justify-between gap-3"><div><p className="mb-1 text-[10px] font-semibold uppercase text-muted">Verification review</p><h2 id="cfo-vr-detail-title" className="m-0 text-lg font-semibold">{selected.title || `Request REQ-${selected.id}`}</h2></div><button type="button" aria-label="Close review" onClick={() => setSelected(null)}><LuX size={18}/></button></header><dl className="mt-4 grid gap-3 sm:grid-cols-2">{[['Request', `REQ-${String(selected.id).padStart(4, '0')}`], ['Requester', selected.requester_name || '—'], ['Department', selected.department_name || '—'], ['Stage', selected.current_level_name || selected.status_display], ['Budget', selected.department_budget?.has_budget ? selected.department_budget.exceeds_available ? 'Over available budget' : 'Within budget' : 'Not checked'], ['Emergency', selected.is_emergency ? 'Yes' : 'No']].map(([label, value]) => <div key={label}><dt className="text-xs text-muted">{label}</dt><dd className="mb-0 mt-1 text-sm font-semibold">{value}</dd></div>)}</dl><div className="mt-4 rounded-lg border border-line bg-surface p-3"><p className="mb-1 text-xs font-semibold">Justification</p><p className="mb-0 whitespace-pre-wrap text-xs">{selected.justification || 'No justification provided.'}</p></div><div className="mt-4"><h3 className="mb-2 text-xs font-semibold">Requested items</h3><ul className="m-0 list-none divide-y divide-line rounded-lg border border-line p-0">{selected.items.map((item, index) => <li key={item.id ?? index} className="flex justify-between gap-3 px-3 py-2 text-xs"><span>{item.item_name || item.catalogue_item_name || item.custom_name || `Item ${index + 1}`} · Qty {item.quantity}</span><strong>{item.line_total != null ? formatMoney(Number(item.line_total)) : 'Price unavailable'}</strong></li>)}</ul></div><p className="mb-0 mt-4 text-[10px] text-muted">Read-only review screen. Verification decisions are handled in the assigned approval workflow.</p></section></div>}
  </DashboardPageLayout>;
}
