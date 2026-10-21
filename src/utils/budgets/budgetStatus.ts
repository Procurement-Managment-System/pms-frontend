export type BudgetStatus = 'unavailable' | 'healthy' | 'near-limit' | 'over-budget';

export function budgetStatus(utilization: number | null): BudgetStatus {
  if (utilization === null || !Number.isFinite(utilization)) return 'unavailable';
  if (utilization > 100) return 'over-budget';
  if (utilization >= 80) return 'near-limit';
  return 'healthy';
}
