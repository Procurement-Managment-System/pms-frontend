import { ApiError } from '../../api/client.ts';

export interface DepartmentHeadAssignment {
  id: number;
  name: string;
  code: string;
  head: { id: string | number } | null;
}

export function departmentForBudgetAccess(userId: string | number, departments: DepartmentHeadAssignment[]) {
  const department = departments.find((item) => String(item.head?.id) === String(userId));
  if (!department) throw new ApiError("You don't have permission to view a department budget.", 403);
  return { id: department.id, name: department.name, code: department.code };
}
