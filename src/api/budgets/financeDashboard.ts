import { request } from '../client.ts';

export interface FinanceFilterOption {
  id: number | string;
  name: string;
  is_current?: boolean;
  campus_id?: number | string | null;
  campus_ids?: (number | string)[];
}

export type FinanceMoney = number | string | null;

export interface FinanceDepartmentBudget {
  id: number | string;
  name: string;
  campus: string;
  allocated: FinanceMoney;
  committed: FinanceMoney;
  spent: FinanceMoney;
  remaining: FinanceMoney;
}

export interface FinanceMonthlySpend {
  month: string;
  committed: FinanceMoney;
  spent: FinanceMoney;
}

export interface FinanceBudgetDashboard {
  calculation_basis: string;
  financial_years: FinanceFilterOption[];
  campuses: FinanceFilterOption[];
  departments: FinanceFilterOption[];
  summary: {
    allocated: FinanceMoney;
    committed: FinanceMoney;
    spent: FinanceMoney;
    remaining: FinanceMoney;
  };
  monthly_spend: FinanceMonthlySpend[];
  department_budgets: FinanceDepartmentBudget[];
}

export interface FinanceBudgetFilters {
  financialYear?: string;
  campus?: string;
  department?: string;
}

export async function loadFinanceBudgetDashboard(
  filters: FinanceBudgetFilters,
  signal?: AbortSignal,
) {
  const query = new URLSearchParams();
  if (filters.financialYear) query.set('financial_year', filters.financialYear);
  if (filters.campus) query.set('campus', filters.campus);
  if (filters.department) query.set('department', filters.department);
  const serialized = query.toString();
  const suffix = serialized ? `?${serialized}` : '';
  return request<FinanceBudgetDashboard>(`/api/finance/budget-dashboard/${suffix}`, { signal });
}
