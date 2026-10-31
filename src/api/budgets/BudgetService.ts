import { listRecords } from '../../hooks/useApiCollection.ts';
import { request, requestWithoutAuth } from '../client.ts';
import { requisitionsApi, type RequisitionRecord } from '../requisitions/requisitions.ts';
import type {
  BudgetAllocationInput,
  BudgetAllocationRecord,
  BudgetCommitment,
  DepartmentBudgetSnapshot,
  FinancialYearRecord,
} from './budgetTypes.ts';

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

function reservedStatus(status: string) {
  return ['SUBMITTED', 'APPROVED', 'RECEIVED', 'DELIVERED', 'VERIFIED', 'DISPUTED'].includes(status.toUpperCase());
}

function requestAmount(record: RequisitionRecord) {
  return record.items.reduce((sum, item) => sum + Number(item.unit_price || 0) * item.quantity, 0);
}

export class BudgetService {
  async getDepartmentBudget(
    signal?: AbortSignal,
    financialYear?: number | string,
    withoutAuth = false,
    departmentId?: number,
  ): Promise<DepartmentBudgetSnapshot> {
    const params = new URLSearchParams();
    if (financialYear) params.set('financial_year', String(financialYear));
    if (departmentId != null) params.set('department', String(departmentId));
    const query = params.size ? `?${params.toString()}` : '';
    const apiRequest = withoutAuth ? requestWithoutAuth : request;
    const response = await apiRequest<ApiBudgetResponse>(`/api/requisitions/budget/${query}`, { signal });
    const requisitionResult = await Promise.allSettled([requisitionsApi.listAll(signal, true)]);
    if (signal?.aborted) throw new DOMException('Budget request was cancelled.', 'AbortError');
    const requisitions = requisitionResult[0]?.status === 'fulfilled' ? requisitionResult[0].value : [];
    const costCenterLabel = (value: string) => {
      const normalized = value.trim().toLowerCase();
      return response.cost_centers.find(
        (center) => center.code.toLowerCase() === normalized || center.name.toLowerCase() === normalized,
      )?.name || value || 'Unassigned';
    };
    const commitments: BudgetCommitment[] = requisitions
      .filter((record) => record.department === response.department.id && reservedStatus(record.status))
      .map((record) => ({
        id: record.id,
        reference: `REQ-${String(record.id).padStart(4, '0')}`,
        title: record.title || 'Purchase request',
        requester: record.requester_name || 'Unknown',
        costCentre: costCenterLabel(record.cost_centre ?? ''),
        status: record.status_display || record.status,
        amount: requestAmount(record),
        date: record.submitted_at || record.updated_at,
      }));
    const allocated = numeric(response.allocated);
    return {
      department: { ...response.department, code: '' },
      commitments,
      commitmentsUnavailable: requisitionResult[0]?.status === 'rejected',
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
      allocations: response.cost_centers.map((center) => ({
        id: center.id,
        cost_center_id: center.id,
        cost_center: center.name,
        cost_center_code: center.code,
        amount: numeric(center.allocated) ?? 0,
      })),
    };
  }

  listAllocations(departmentId: number, financialYearId?: number, signal?: AbortSignal) {
    const query = new URLSearchParams({ department: String(departmentId) });
    if (financialYearId) query.set('financial_year', String(financialYearId));
    return listRecords<BudgetAllocationRecord>(`/api/budget-allocations/?${query}`, signal, true);
  }

  listAllocationsForFinancialYear(financialYearId: number, signal?: AbortSignal) {
    const query = new URLSearchParams({ financial_year: String(financialYearId) });
    return listRecords<BudgetAllocationRecord>(`/api/budget-allocations/?${query}`, signal, true);
  }

  saveAllocation(input: BudgetAllocationInput, id?: number) {
    return requestWithoutAuth<BudgetAllocationRecord>(id ? `/api/budget-allocations/${id}/` : '/api/budget-allocations/', {
      method: id ? 'PATCH' : 'POST',
      body: JSON.stringify(input),
    });
  }

  listFinancialYears(currentOnly = false, signal?: AbortSignal) {
    return listRecords<FinancialYearRecord>(`/api/financial-years/${currentOnly ? '?current=true' : ''}`, signal, true);
  }

  saveFinancialYear(input: Omit<FinancialYearRecord, 'id'>, id?: number) {
    return requestWithoutAuth<FinancialYearRecord>(id ? `/api/financial-years/${id}/` : '/api/financial-years/', {
      method: id ? 'PATCH' : 'POST',
      body: JSON.stringify(input),
    });
  }
}

export const budgetService = new BudgetService();
