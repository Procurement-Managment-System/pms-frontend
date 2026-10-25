import { ApiError, request } from '../client.ts';
import { listRecords } from '../../hooks/useApiCollection.ts';
import { requisitionsApi, type RequisitionRecord } from '../requisitions/requisitions.ts';
import { departmentForBudgetAccess, type DepartmentHeadAssignment } from '../../access/department-head/budgetAccess.ts';
import type { BudgetCommitment, DepartmentBudgetSnapshot } from './budgetTypes.ts';

interface SessionResponse { authenticated: boolean; user: { id: string } | null; }
interface CostCentreResponse { id: number; name: string; code: string; department_id: number; is_active: boolean; }
function requestAmount(record: RequisitionRecord) { return record.items.reduce((sum, item) => sum + Number(item.unit_price || 0) * item.quantity, 0); }
function reservedStatus(status: string) { return ['SUBMITTED', 'APPROVED'].includes(status.toUpperCase()); }

export class BudgetService {
  async getDepartmentBudget(signal?: AbortSignal): Promise<DepartmentBudgetSnapshot> {
    const session = await request<SessionResponse>('/auth/session/', { signal });
    if (!session.authenticated || !session.user) {
      window.dispatchEvent(new Event('greenhill:session-expired'));
      throw new ApiError('Your session has expired. Please sign in again.', 401);
    }
    const [departments, costCentres, requisitions] = await Promise.all([
      listRecords<DepartmentHeadAssignment>('/api/departments/', signal),
      listRecords<CostCentreResponse>('/api/cost-centers/', signal),
      requisitionsApi.list(signal),
    ]);
    const department = departmentForBudgetAccess(session.user.id, departments);
    const departmentCostCentres = costCentres.filter((item) => item.department_id === department.id && item.is_active);
    const costCentreLabel = (value: string) => {
      const normalized = value.trim().toLowerCase();
      return departmentCostCentres.find((item) => item.code.toLowerCase() === normalized || item.name.toLowerCase() === normalized)?.name || value || 'Unassigned';
    };
    const commitments: BudgetCommitment[] = requisitions
      .filter((record) => record.department === department.id && reservedStatus(record.status))
      .map((record) => ({ id: record.id, reference: `REQ-${String(record.id).padStart(4, '0')}`, title: record.title || 'Purchase request', requester: record.requester_name || 'Unknown', costCentre: costCentreLabel(record.cost_centre??''), status: record.status_display || record.status, amount: requestAmount(record), date: record.submitted_at || record.updated_at }));
    return { department, commitments, allocation: null, allocationUnavailableReason: 'The backend has no department budget allocation field or budget endpoint yet.', costCentreCount: departmentCostCentres.length };
  }
}

export const budgetService = new BudgetService();
