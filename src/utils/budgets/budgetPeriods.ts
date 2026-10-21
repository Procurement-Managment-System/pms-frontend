import type { BudgetCommitment } from '../../api/budgets/budgetTypes.ts';

export function periodKey(date: string) {
  const parsed = new Date(date);
  return Number.isNaN(parsed.getTime()) ? '' : `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}`;
}

export function availablePeriods(commitments: BudgetCommitment[]) {
  return [...new Set(commitments.map((item) => periodKey(item.date)).filter(Boolean))].sort().reverse();
}

export function labelPeriod(period: string) {
  const [year, month] = period.split('-').map(Number);
  return new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric' }).format(new Date(year, month - 1, 1));
}
