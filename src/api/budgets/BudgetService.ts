import { request } from '../client.ts';
import type { DepartmentBudgetSnapshot } from './budgetTypes.ts';

interface ApiBudgetResponse {
  department: { id: number; name: string };
  financial_year: {
    id: number;
    name: string;
    start_date: string;
    end_date: string;
    is_closed: boolean;
  } | null;
  available_years: { id: number; name: string }[];
  has_budget: boolean;
  allocated: string;
  pending: string;
  committed: string;
  spent: string;
  available: string;
  utilization_percent: string | null;
  cost_centers: {
    id: number;
    code: string;
    name: string;
    allocated: string;
    lines: { id: number; code: string; name: string; gl_code: string; amount: string }[];
  }[];
}

const numeric = (value: string | number | null | undefined): number | null => {
  if (value == null || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

export class BudgetService {
  async getDepartmentBudget(signal?: AbortSignal, financialYear?: number | string): Promise<DepartmentBudgetSnapshot> {
    const query = financialYear ? `?financial_year=${encodeURIComponent(String(financialYear))}` : '';
    const response = await request<ApiBudgetResponse>(`/api/requisitions/budget/${query}`, { signal });
    const allocated = response.cost_centers.reduce(
      (total, costCenter) => total + (numeric(costCenter.allocated) ?? 0),
      0,
    );
    return {
      department: { ...response.department, code: '' },
      commitments: [],
      allocation: response.has_budget ? allocated : null,
      allocationUnavailableReason: response.has_budget ? '' : 'No budget is configured for this department.',
      costCentreCount: response.cost_centers.length,
      pending: numeric(response.pending) ?? 0,
      committed: numeric(response.committed) ?? 0,
      spent: numeric(response.spent) ?? 0,
      available: numeric(response.available),
      utilizationPercent: numeric(response.utilization_percent),
      financialYear: response.financial_year,
      availableYears: response.available_years,
      costCenters: response.cost_centers.map((center) => ({
        ...center,
        allocated: numeric(center.allocated) ?? 0,
        lines: center.lines.map((line) => ({ ...line, amount: numeric(line.amount) ?? 0 })),
      })),
    };
  }
}

export const budgetService = new BudgetService();
