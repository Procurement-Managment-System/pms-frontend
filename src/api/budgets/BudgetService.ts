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
  department_id: number;
  department: { id: number; name: string; code: string };
  managed_by: string;
  status: string;
  available: boolean;
  allocated: string | null;
  allocation: string | null;
  committed: string;
  spent: string | null;
  remaining: string | null;
  reason: string;
  allocation_unavailable_reason: string;
  financial_year: {
    id: number;
    name: string;
    start_date: string;
    end_date: string;
    is_closed: boolean;
  } | null;
  allocations: {
    id: number;
    cost_center_id: number;
    cost_center: string;
    cost_center_code: string;
    amount: string;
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
    const apiRequest = withoutAuth ? requestWithoutAuth : request;
    const department = departmentId == null
      ? await apiRequest<{ id: number; name: string; code: string }>('/api/departments/my/', { signal })
      : null;
    const resolvedDepartmentId = departmentId ?? department!.id;
    const yearQuery = financialYear ? `?financial_year=${encodeURIComponent(String(financialYear))}` : '';
    const response = await apiRequest<ApiBudgetSummary>(`/api/department-budgets/${resolvedDepartmentId}/${yearQuery}`, { signal });
    const requisitionResult = await Promise.allSettled([requisitionsApi.listAll(signal, withoutAuth)]);
    if (signal?.aborted) throw new DOMException('Budget request was cancelled.', 'AbortError');
    const requisitions = requisitionResult[0]?.status === 'fulfilled' ? requisitionResult[0].value : [];
    const costCenterLabel = (value: string) => {
      const normalized = value.trim().toLowerCase();
      return response.allocations.find(
        (allocation) => allocation.cost_center_code.toLowerCase() === normalized || allocation.cost_center.toLowerCase() === normalized,
      )?.cost_center || value || 'Unassigned';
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
    const allocated = numeric(response.allocation ?? response.allocated);
    const costCenters = response.allocations.map((allocation) => ({
      id: allocation.cost_center_id,
      code: allocation.cost_center_code,
      name: allocation.cost_center,
      allocated: numeric(allocation.amount) ?? 0,
      lines: [] as { id: number; code: string; name: string; gl_code: string; amount: number }[],
    }));
    return {
      department: response.department,
      commitments,
      commitmentsUnavailable: requisitionResult[0]?.status === 'rejected',
      allocation: allocated,
      allocationUnavailableReason: response.allocation_unavailable_reason || response.reason,
      costCentreCount: costCenters.length,
      pending: 0,
      committed: numeric(response.committed) ?? 0,
      spent: numeric(response.spent),
      available: numeric(response.remaining),
      utilizationPercent: allocated ? (numeric(response.committed) ?? 0) / allocated * 100 : null,
      financialYear: response.financial_year,
      availableYears: [],
      costCenters,
      allocations: response.allocations.map((allocation) => ({
        id: allocation.id,
        cost_center_id: allocation.cost_center_id,
        cost_center: allocation.cost_center,
        cost_center_code: allocation.cost_center_code,
        amount: numeric(allocation.amount) ?? 0,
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
