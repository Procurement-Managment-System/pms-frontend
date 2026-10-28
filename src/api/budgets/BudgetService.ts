import { listRecords } from '../../hooks/useApiCollection.ts';
import { requestWithoutAuth } from '../client.ts';
import { requisitionsApi, type RequisitionRecord } from '../requisitions/requisitions.ts';
import { departmentForBudgetAccess, type DepartmentHeadAssignment } from '../../access/department-head/budgetAccess.ts';
import type { BudgetAllocationInput, BudgetAllocationRecord, BudgetCommitment, DepartmentBudgetSnapshot, FinancialYearRecord } from './budgetTypes.ts';

interface CostCentreResponse { id: number; name: string; code: string; department_id: number; is_active: boolean; }
interface DepartmentBudgetResponse {
  department: { id: number; name: string; code: string };
  financial_year: DepartmentBudgetSnapshot['financialYear'];
  allocation: string | null;
  committed: string | null;
  allocations: { id: number; cost_center_id: number; cost_center: string; cost_center_code: string; amount: string }[];
  allocation_unavailable_reason: string;
}
function requestAmount(record: RequisitionRecord) { return record.items.reduce((sum, item) => sum + Number(item.unit_price || 0) * item.quantity, 0); }
function reservedStatus(status: string) { return ['SUBMITTED', 'APPROVED', 'RECEIVED', 'DELIVERED', 'VERIFIED', 'DISPUTED'].includes(status.toUpperCase()); }

export class BudgetService {
  async getDepartmentBudget(signal?: AbortSignal, departmentId?: number): Promise<DepartmentBudgetSnapshot> {
    const departments = await listRecords<DepartmentHeadAssignment>('/api/departments/', signal, true);
    const department = departmentForBudgetAccess(departments, departmentId);
    const allocationSummary = await requestWithoutAuth<DepartmentBudgetResponse>(`/api/department-budgets/${department.id}/`, { signal });
    const [costCentreResult, requisitionResult] = await Promise.allSettled([
      listRecords<CostCentreResponse>('/api/cost-centers/', signal, true),
      requisitionsApi.list(signal, true),
    ]);
    if (signal?.aborted) throw new DOMException('Budget request was cancelled.', 'AbortError');
    const costCentres = costCentreResult.status === 'fulfilled' ? costCentreResult.value : [];
    const requisitions = requisitionResult.status === 'fulfilled' ? requisitionResult.value : [];
    const departmentCostCentres = costCentres.filter((item) => item.department_id === department.id && item.is_active);
    const costCentreLabel = (value: string) => {
      const normalized = value.trim().toLowerCase();
      return departmentCostCentres.find((item) => item.code.toLowerCase() === normalized || item.name.toLowerCase() === normalized)?.name || value || 'Unassigned';
    };
    const commitments: BudgetCommitment[] = requisitions
      .filter((record) => record.department === department.id && reservedStatus(record.status))
      .map((record) => ({ id: record.id, reference: `REQ-${String(record.id).padStart(4, '0')}`, title: record.title || 'Purchase request', requester: record.requester_name || 'Unknown', costCentre: costCentreLabel(record.cost_centre??''), status: record.status_display || record.status, amount: requestAmount(record), date: record.submitted_at || record.updated_at }));
    return {
      department,
      commitments,
      committed: Number(allocationSummary.committed ?? 0),
      commitmentsUnavailable: requisitionResult.status === 'rejected',
      allocation: allocationSummary.allocation == null ? null : Number(allocationSummary.allocation),
      allocationUnavailableReason: allocationSummary.allocation_unavailable_reason,
      costCentreCount: departmentCostCentres.length || new Set(allocationSummary.allocations.map((item) => item.cost_center_id)).size,
      financialYear: allocationSummary.financial_year,
      allocations: allocationSummary.allocations.map((item) => ({ ...item, amount: Number(item.amount) })),
    };
  }

  listAllocations(departmentId: number, financialYearId?: number, signal?: AbortSignal) {
    const query = new URLSearchParams({ department: String(departmentId) });
    if (financialYearId) query.set('financial_year', String(financialYearId));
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
