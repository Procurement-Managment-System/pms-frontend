import type { RequisitionRecord } from '../api/requisitions/requisitions.ts';

export function requestBudgetStatus(record: RequisitionRecord | undefined, failed = false) {
  if (failed) return { label: 'Check failed', reason: 'The budget check could not be loaded. Use Refresh to retry.', kind: 'unknown' } as const;
  if (!record) return { label: 'Checking', reason: 'Loading the budget check.', kind: 'unknown' } as const;
  const budget = record.department_budget;
  if (!budget) return { label: 'Budget unavailable', reason: 'No budget check is available for this request.', kind: 'unknown' } as const;
  if (!budget.has_budget) return { label: 'Budget unavailable', reason: 'No approved budget allocation was found for this school, department and period.', kind: 'unknown' } as const;
  if (budget.request_total == null || budget.available_after_request == null) return { label: 'Budget or price unavailable', reason: budget.item_budget_issue || 'A matching item price or budget balance is unavailable.', kind: 'unknown' } as const;
  if (budget.exceeds_available) return { label: 'Insufficient', reason: budget.item_budget_issue || 'The request exceeds the available budget.', kind: 'insufficient' } as const;
  if (budget.item_budget_issue) return { label: 'Budget or price unavailable', reason: budget.item_budget_issue, kind: 'unknown' } as const;
  return { label: 'Available', reason: `Available: UGX ${Number(budget.available).toLocaleString()}; after this request: UGX ${Number(budget.available_after_request).toLocaleString()}.`, kind: 'available' } as const;
}
