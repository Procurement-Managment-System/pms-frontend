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

interface ApiBudgetSummary {
  department: { id: number; name: string; code: string };
  has_budget: boolean;
  allocated: string;
  pending: string;
  committed: string;
  spent: string;
  available: string;
  utilization_percent: string | null;
  financial_year: {
    id: number;
    name: string;
    start_date: string;
    end_date: string;
    is_closed: boolean;
  } | null;
  available_years: { id: number; name: string }[];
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

function requestAmount(record: RequisitionRecord): number | null {
  if (!record.items.length || record.items.some((item) => item.unit_price == null)) return null;
  return record.items.reduce((sum, item) => sum + Number(item.unit_price) * item.quantity, 0);
}

export class BudgetService {
  async getDepartmentBudget(
    signal?: AbortSignal,
    financialYear?: number | string,
    withoutAuth = false,
    departmentId?: number,
  ): Promise<DepartmentBudgetSnapshot> {
    const apiRequest = withoutAuth ? requestWithoutAuth : request;
    const query = new URLSearchParams();
    if (financialYear) query.set('financial_year', String(financialYear));
    if (departmentId != null) query.set('department', String(departmentId));
    const suffix = query.size ? `?${query}` : '';
    const response = await apiRequest<ApiBudgetSummary>(`/api/requisitions/budget/${suffix}`, { signal });
    const requisitionResult = await Promise.allSettled([requisitionsApi.listAll(signal, withoutAuth)]);
    if (signal?.aborted) throw new DOMException('Budget request was cancelled.', 'AbortError');
    const requisitions = requisitionResult[0]?.status === 'fulfilled' ? requisitionResult[0].value : [];
    const costCenterLabel = (value: string) => {
      const normalized = value.trim().toLowerCase();
      return response.cost_centers.find(
        (costCenter) => costCenter.code.toLowerCase() === normalized || costCenter.name.toLowerCase() === normalized,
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
    const allocated = response.has_budget ? numeric(response.allocated) : null;
    const costCenters = response.cost_centers.map((costCenter) => ({
      id: costCenter.id,
      code: costCenter.code,
      name: costCenter.name,
      allocated: numeric(costCenter.allocated) ?? 0,
      lines: costCenter.lines.map((line) => ({ ...line, amount: numeric(line.amount) ?? 0 })),
    }));
    return {
      department: response.department,
      commitments,
      commitmentsUnavailable: requisitionResult[0]?.status === 'rejected',
      allocation: allocated,
      allocationUnavailableReason: response.has_budget ? '' : `No budget has been allocated to ${response.department.name} for this financial year. Available balance and utilization are unavailable until an allocation is made.`,
      costCentreCount: costCenters.length,
      pending: numeric(response.pending) ?? 0,
      committed: numeric(response.committed) ?? 0,
      spent: numeric(response.spent),
      available: response.has_budget ? numeric(response.available) : null,
      utilizationPercent: response.has_budget ? numeric(response.utilization_percent) : null,
      financialYear: response.financial_year,
      availableYears: response.available_years,
      costCenters,
      allocations: response.cost_centers.map((costCenter) => ({
        id: costCenter.id,
        cost_center_id: costCenter.id,
        cost_center: costCenter.name,
        cost_center_code: costCenter.code,
        amount: numeric(costCenter.allocated) ?? 0,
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
