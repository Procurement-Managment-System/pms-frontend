import type { Department, User } from '../../../../types';

export type DepartmentForm = Omit<Department, 'id' | 'headName'>;

export function filterDepartments(departments: Department[], query: string) {
  const normalizedQuery = query.trim().toLowerCase();
  if (!normalizedQuery) return departments;
  return departments.filter((department) =>
    `${department.name} ${department.description} ${department.headName}`
      .toLowerCase()
      .includes(normalizedQuery),
  );
}

export function buildDepartment(
  form: DepartmentForm,
  editing: Department | null,
  users: User[],
  campuses: string[],
  id: string,
): { department: Department; error: '' } | { department: null; error: string } {
  const head = form.headId
    ? users.find((user) => user.id === form.headId && user.status === 'Active')
    : undefined;
  if (form.headId && !head) return { department: null, error: 'Select an active department head.' };
  if (!form.name.trim()) return { department: null, error: 'Enter a department name.' };
  if (!campuses.includes(form.campus)) return { department: null, error: 'Select a campus.' };
  return {
    department: {
      ...form,
      name: form.name.trim(),
      id: editing?.id ?? id,
      headName: head?.name ?? '',
    },
    error: '',
  };
}
