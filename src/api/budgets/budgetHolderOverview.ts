import { request } from '../client.ts';
import type { BudgetDepartment, FinancialYearRecord } from './budgetTypes.ts';

interface BudgetTotals {
  allocated: string;
  available: string;
  committed: string;
  pending: string;
  spent: string;
}

export interface BudgetHolderOverview extends BudgetTotals {
  financial_year: FinancialYearRecord | null;
  available_years: Array<{ id: number; name: string }>;
  currency: string;
  departments: Array<BudgetTotals & { department: BudgetDepartment; has_budget: boolean }>;
}

export function getBudgetHolderOverview(signal?: AbortSignal) {
  return request<BudgetHolderOverview>('/api/budget-holder/budget-overview/', { signal });
}
