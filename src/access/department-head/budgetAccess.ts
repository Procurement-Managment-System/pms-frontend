import { ApiError } from '../../api/client.ts';

export interface DepartmentHeadAssignment {
  id: number;
  name: string;
  code: string;
  head: { id: string | number } | null;
}

export function departmentForBudgetAccess(departments: DepartmentHeadAssignment[]) {
  // Budget pages run in the department-head workspace, which does not provide
  // an authenticated user id. Use the first department with an assigned head.
  const department = departments.find((item) => item.head !== null);
  if (!department) throw new ApiError("You don't have permission to view a department budget.", 403);
  return { id: department.id, name: department.name, code: department.code };
}
