import type { CostCenter } from '../../../types';

export interface CostCenterApiRecord {
  id: number;
  name: string;
  code: string;
  department_id: number;
  department_name: string;
  campus: string;
  owner_id: number | null;
  owner_name: string;
  is_active: boolean;
}

export function mapCostCenter(record: CostCenterApiRecord): CostCenter {
  return {
    id: String(record.id),
    name: record.name,
    code: record.code,
    departmentId: String(record.department_id),
    departmentName: record.department_name,
    campus: record.campus,
    ownerId: record.owner_id == null ? '' : String(record.owner_id),
    ownerName: record.owner_name,
    status: record.is_active ? 'Active' : 'Inactive',
  };
}

export function costCenterSavePayload(costCenter: CostCenter) {
  return {
    name: costCenter.name,
    code: costCenter.code,
    department_id: Number(costCenter.departmentId),
    campus: costCenter.campus,
    owner_id: costCenter.ownerId ? Number(costCenter.ownerId) : null,
    is_active: costCenter.status === 'Active',
  };
}
