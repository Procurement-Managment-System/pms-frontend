import { request } from '../client.ts';

export interface ProcurementBudgetSummary {
  financial_year: string | null;
  allocated: number | string;
  committed: number | string;
  spent: number | string;
  used: number | string;
  available: number | string;
  utilization_percent: number | string | null;
  calculation_basis: string;
}

export const procurementBudgetSummaryApi = {
  get: (signal?: AbortSignal) =>
    request<ProcurementBudgetSummary>('/api/procurement/budget-summary/', { signal }),
};
