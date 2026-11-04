import type { BudgetCommitment, BudgetMetric } from '../../../api/budgets/budgetTypes.ts';
import { formatBudgetAmount, formatBudgetDate } from '../../../utils/budgets/budgetFormatters.ts';
import { labelPeriod } from '../../../utils/budgets/budgetPeriods.ts';
import { budgetStatus, type BudgetStatus } from '../../../utils/budgets/budgetStatus.ts';
import { useRequestBudgetImpact } from '../../../hooks/department-head/budgets/useRequestBudgetImpact.ts';
import { useMemo } from 'react';
import { LuTriangleAlert } from 'react-icons/lu';

export function BudgetPageHeader({ title, departmentName, onBack, backLabel = 'Requests' }: { title: string; departmentName?: string; onBack: () => void; backLabel?: string }) {
  return <div className="flex min-w-0 flex-col gap-1">
    <button type="button" className="w-fit rounded px-1 py-1 text-[11px] font-medium text-[#4778bd] hover:bg-[#4778bd]/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4778bd]" onClick={onBack}>← {backLabel}</button>
    <h1 className="m-0 text-[20px] font-bold leading-tight text-content">{title}</h1>
    {departmentName && <p className="m-0 text-[11px] text-muted">{departmentName}</p>}
  </div>;
}

export function BudgetSummaryCards({ allocation, available, commitments, utilization, onOpen, interactive = true }: { allocation: number | null; available: number | null; commitments: number; utilization: number | null; onOpen: (metric: BudgetMetric) => void; interactive?: boolean }) {
  const cards: { key: BudgetMetric; label: string; amount: number | null; description: string }[] = [
    { key: 'allocation', label: 'Total budget', amount: allocation, description: 'Approved department allocation' },
    { key: 'available', label: 'Available balance', amount: available, description: 'Allocation less commitments' },
    { key: 'commitments', label: 'Commitments', amount: commitments, description: 'Approved and pending requests' },
    { key: 'utilization', label: 'Utilization', amount: utilization, description: 'Share of approved allocation' },
  ];
  const cardClass = 'grid min-h-[92px] content-start gap-1.5 rounded-xl border border-line bg-panel p-3 text-left text-content shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-[#a5b9d6] hover:shadow-lg';
  return <div className="grid grid-cols-2 gap-2.5 xl:grid-cols-4">{cards.map((card) => {
    const content = <><span className="text-[10px] text-muted">{card.label}</span><strong className="text-[17px] leading-tight font-semibold text-content">{card.key === 'utilization' ? card.amount === null ? 'Unavailable' : `${card.amount.toFixed(0)}%` : formatBudgetAmount(card.amount)}</strong><small className="text-[9px] text-subtle">{card.description}</small></>;
    return interactive ? <button type="button" key={card.key} className={`${cardClass} cursor-pointer`} onClick={() => onOpen(card.key)}>{content}</button> : <div key={card.key} className={cardClass}>{content}</div>;
  })}</div>;
}

const statusTone: Record<BudgetStatus, string> = {
  healthy: 'bg-[#e9f4ed] text-[#287448] dark:bg-[#163d2d] dark:text-[#8ed4a4]',
  'near-limit': 'bg-[#fff4d6] text-[#946400] dark:bg-[#493a1d] dark:text-[#f1c768]',
  'over-budget': 'bg-[#fde8e8] text-[#a52f2f] dark:bg-[#4b252a] dark:text-[#f3a0a0]',
  unavailable: 'bg-[#edf0f5] text-[#637083] dark:bg-[#343c52] dark:text-[#c1c8d5]',
};

export function BudgetStatusBadge({ status, utilization, label: customLabel }: { status?: BudgetStatus; utilization?: number | null; label?: string }) {
  const value = status || budgetStatus(utilization ?? null);
  const label = customLabel || (value === 'healthy' ? 'Within budget' : value === 'near-limit' ? 'Near limit' : value === 'over-budget' ? 'Over budget' : 'Allocation unavailable');
  return <span className={`inline-flex w-max whitespace-nowrap rounded-full px-2 py-1 text-[9px] font-semibold ${statusTone[value]}`}>{label}</span>;
}

const utilizationFill = { healthy: 'bg-[#426ba4]', 'near-limit': 'bg-[#db9b19]', 'over-budget': 'bg-[#d74949]', unavailable: 'bg-[#8490a3]' } as const;

export function BudgetUtilizationProgress({ value }: { value: number | null }) {
  const status = budgetStatus(value);
  const width = value === null ? 0 : Math.max(0, Math.min(value, 100));
  return <div className="flex items-center gap-2.5 text-[10px] text-muted">
    <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#e9edf3] dark:bg-[#343c52]" role="progressbar" aria-label="Budget utilization" aria-valuemin={0} aria-valuemax={100} aria-valuenow={value === null ? undefined : width} aria-valuetext={value === null ? 'Unavailable' : `${value.toFixed(1)} percent utilized`}><span className={`block h-full rounded-full transition-all duration-300 ${utilizationFill[status]}`} style={{ width: `${width}%` }} /></div>
    <span>{value === null ? '—' : `${value.toFixed(0)}%`}</span>
  </div>;
}

export function BudgetUtilizationCard({ value, onClick }: { value: number | null; onClick: () => void }) {
  return <button type="button" className="grid w-full gap-2.5 rounded-xl border border-line bg-panel p-3.5 text-left text-content shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-[#a5b9d6] hover:shadow-lg" onClick={onClick}>
    <div className="flex items-center justify-between gap-3"><span className="text-[10px] text-muted">Utilization</span><BudgetStatusBadge utilization={value} /></div>
    <BudgetUtilizationProgress value={value} />
    <small className="text-[9px] text-subtle">Reserved commitments as a share of approved allocation.</small>
  </button>;
}

export function BudgetCommitmentRow({ item, onView }: { item: BudgetCommitment; onView: (id: number) => void }) {
  return <tr className="border-t border-line align-middle text-[10px] text-muted"><td className="whitespace-normal px-3 py-2.5"><strong className="block font-semibold text-content">{item.reference}</strong><small className="mt-0.5 block text-[9px] text-subtle">{item.title}</small></td><td className="px-3 py-2.5">{item.costCentre}</td><td className="px-3 py-2.5">{item.requester}</td><td className="px-3 py-2.5"><BudgetStatusBadge status={item.status.toUpperCase() === 'APPROVED' ? 'healthy' : 'near-limit'} label={item.status} /></td><td className="px-3 py-2.5">{formatBudgetAmount(item.amount)}</td><td className="px-3 py-2.5">{formatBudgetDate(item.date)}</td><td className="px-3 py-2.5"><button className="whitespace-nowrap rounded-md bg-[#eaf0fa] px-2 py-1.5 text-[9px] font-medium text-[#345b91] hover:brightness-95 dark:bg-[#2e3b56] dark:text-[#c1d4f1]" type="button" onClick={() => onView(item.id)}>View request</button></td></tr>;
}

export function BudgetEmptyState({ title = 'No budget commitments yet', detail = 'Approved and pending requests that reserve budget will appear here.' }: { title?: string; detail?: string }) {
  return <div className="px-4 py-7 text-center"><strong className="text-[12px] font-semibold text-content">{title}</strong><p className="mt-1 text-[10px] text-subtle">{detail}</p></div>;
}

export function BudgetCommitmentsTable({ items, onViewRequest }: { items: BudgetCommitment[]; onViewRequest: (id: number) => void }) {
  return <section className="overflow-hidden rounded-xl border border-line bg-panel text-content shadow-sm"><div className="px-4 pt-3.5 pb-2.5"><h2 className="m-0 text-[13px] font-bold text-content">Commitments</h2><p className="mt-1 text-[9px] text-subtle">Approved and pending requests reserving department funds</p></div>
    {!items.length ? <BudgetEmptyState /> : <div className="w-full overflow-x-auto"><table className="w-full min-w-[750px] border-collapse bg-panel text-left text-[10px] text-content"><thead><tr className="bg-table text-[9px] font-bold tracking-wide text-muted uppercase">{['Request', 'Cost centre', 'Requester', 'Status', 'Reserved', 'Updated', 'Action'].map((heading) => <th className="whitespace-nowrap px-3 py-2.5" key={heading}>{heading}</th>)}</tr></thead><tbody>{items.map((item) => <BudgetCommitmentRow key={item.id} item={item} onView={onViewRequest} />)}</tbody></table></div>}
  </section>;
}

export function BudgetPeriodSelector({ value, periods, onChange }: { value: string; periods: string[]; onChange: (period: string) => void }) {
  return <label className="block w-full sm:w-auto"><span className="sr-only">Budget period</span><select className="min-h-9 w-full min-w-0 rounded-lg border border-line bg-panel px-3 py-2 text-[11px] text-content sm:min-w-[150px]" value={value} onChange={(event) => onChange(event.target.value)}><option value="all">All periods</option>{periods.map((period) => <option key={period} value={period}>{labelPeriod(period)}</option>)}</select></label>;
}

export function BudgetErrorState({ status, message, onRetry }: { status?: number; message: string; onRetry: () => void }) {
  const text = status === 403
    ? "You don't have permission to view this department budget."
    : status === 401
      ? 'Your session has expired. Please sign in again.'
      : status === 404
        ? 'The budget service could not find this route or department. Check the API deployment and your department assignment.'
        : status != null && status >= 500
          ? `The budget service is temporarily unavailable (HTTP ${status}). Please retry in a moment.`
          : message;
  const title = status === 502 || (status != null && status >= 500)
    ? 'Budget service unavailable'
    : status === 401
      ? 'Sign-in required'
      : status === 403
        ? 'Access denied'
        : 'Unable to load budgets';
  const detail = status === 502
    ? 'The budget service did not respond. Check that the backend service is running, then retry.'
    : text;
  return <section className="budget-service-error" role="alert" aria-live="assertive">
    <div className="budget-service-error__icon"><LuTriangleAlert size={19} aria-hidden="true" /></div>
    <div className="budget-service-error__copy"><h2>{title}</h2><p>{detail}</p>{status != null && <small>Error code: HTTP {status}</small>}</div>
    {status !== 401 && status !== 403 && <button className="budget-service-error__retry" type="button" onClick={onRetry}>Retry</button>}
  </section>;
}

export function BudgetLoadingState() {
  return <div className="grid grid-cols-[auto_1fr] items-center gap-3 rounded-xl border border-line bg-panel p-5 text-[11px] text-muted" role="status" aria-live="polite"><span className="size-[18px] animate-spin rounded-full border-2 border-[#dbe3ee] border-t-[#5178b0]" /><strong>Loading department budget…</strong><div className="col-span-2 h-[74px] animate-pulse rounded-lg bg-slate-100 dark:bg-[#292f43]" /></div>;
}

export function OverBudgetWarning({ exceeds, amount }: { exceeds: boolean; amount: string }) {
  if (!exceeds) return null;
  return <div className="mt-3 grid gap-1 rounded-lg border border-[#efbebe] bg-[#fff0f0] px-3 py-2.5 text-[10px] text-[#9c3232] dark:border-[#6e3438] dark:bg-[#43252b] dark:text-[#ffb1b1]" role="alert"><strong>Request exceeds available budget</strong><span>This request would exceed the current available balance by {amount}.</span></div>;
}

export function RequestBudgetImpact({ 
  items, 
}: {
     items: { unit_price?: string | number | null; quantity: number }[] 
    }) {
      const normalizedItems = useMemo(() => items.map((item) => ({ unit_price: item.unit_price ?? null, quantity: item.quantity })),
       [items],
      );

  const { data, loading, error } = useRequestBudgetImpact(normalizedItems);
  const panel = 'my-3 rounded-xl border border-line bg-panel p-4 text-content';
  if (loading) return <section className={`${panel} text-[11px] text-muted`} role="status"><strong>Loading budget impact…</strong></section>;
  if (error) return <section className={panel} role="status"><h2 className="m-0 text-[13px] font-semibold">Budget impact</h2><p className="mt-2 text-[10px] text-muted">{error.status === 403 ? "You don't have permission to view budget details." : error.status === 401 ? 'Your session has expired.' : error.message}</p></section>;
  if (!data) return null;
  return <section className={panel}>
    <div className="flex items-start justify-between gap-3"><div><h2 className="m-0 text-[13px] font-semibold">Budget impact</h2><p className="mt-1 text-[10px] text-muted">{data.snapshot.department.name}</p></div><strong className="text-[15px]">{formatBudgetAmount(data.impact.requestCost)}</strong></div>
    <dl className="mt-3.5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">{[['Request cost', data.impact.requestCost], ['Balance before', data.impact.balanceBefore], ['Balance after', data.impact.balanceAfter]].map(([label, amount]) => <div className="rounded-lg bg-slate-50 p-2.5 dark:bg-[#292f43]" key={String(label)}><dt className="text-[9px] text-subtle">{label}</dt><dd className="mt-1 text-[11px] font-semibold">{formatBudgetAmount(amount as number | null)}</dd></div>)}</dl>
    {data.impact.balanceBefore === null && <p className="text-[10px] text-[#8a6717] dark:text-[#f1c768]">The backend has not provided an approved allocation, so the balance impact cannot yet be verified.</p>}
    <OverBudgetWarning exceeds={data.impact.exceedsBalance} amount={formatBudgetAmount(Math.abs(data.impact.balanceAfter || 0))} />
  </section>;
}
