import type { BudgetCommitment } from '../../api/budgets/budgetTypes.ts';

export function commitmentTotal(items: BudgetCommitment[]): number | null {
  if (items.some((item) => item.amount === null)) return null;
  return items.reduce((total, item) => total + (item.amount ?? 0), 0);
}

export function availableBalance(allocation: number | null, commitments: number) {
  return allocation === null ? null : allocation - commitments;
}

export function utilizationPercent(allocation: number | null, commitments: number) {
  return allocation === null || allocation <= 0 ? null : (commitments / allocation) * 100;
}

export function requestTotal(items: { unit_price: string | number | null; quantity: number }[]) {
  return items.reduce((sum, item) => sum + Number(item.unit_price || 0) * item.quantity, 0);
}
