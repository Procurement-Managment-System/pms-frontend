import { ApiError } from '../../api/client.ts';

export interface DepartmentHeadAssignment {
  id: number;
  name: string;
  code: string;
  head: { id: string | number } | null;
  is_active?: boolean;
}

export function departmentForBudgetAccess(departments: DepartmentHeadAssignment[], departmentId?: number) {
  const activeDepartments = departments.filter((item) => item.is_active !== false);
  if (departmentId !== undefined) {
    const selected = activeDepartments.find((item) => item.id === departmentId);
    if (!selected) throw new ApiError('The selected department is inactive or unavailable.');
    return { id: selected.id, name: selected.name, code: selected.code };
  }
  // In preview mode there may be no signed-in user or assigned head. Use the
  // sole active department only when that choice is unambiguous.
  const department = activeDepartments.find((item) => item.head !== null)
    ?? (activeDepartments.length === 1 ? activeDepartments[0] : undefined);
  if (!department) throw new ApiError('Select or assign a department head before viewing a department budget.');
  return { id: department.id, name: department.name, code: department.code };
}
