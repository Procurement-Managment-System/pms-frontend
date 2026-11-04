import type { CostCenter, Department, User } from '../types';

export type CostCenterForm = Omit<CostCenter, 'id' | 'departmentName' | 'ownerName' | 'createdByName' | 'createdAt' | 'updatedAt'>;

export function filterCostCenters(items: CostCenter[], query: string) {
  const term = query.trim().toLowerCase();
  if (!term) return items;
  return items.filter((item) =>
    `${item.name} ${item.code} ${item.departmentName} ${item.campus} ${item.ownerName}`
      .toLowerCase()
      .includes(term),
  );
}

export function buildCostCenter(
  form: CostCenterForm,
  editing: CostCenter | null,
  departments: Department[],
  users: User[],
  existing: CostCenter[],
  id: string,
): { costCenter: CostCenter; error: '' } | { costCenter: null; error: string } {
  const name = form.name.trim();
  const code = form.code.trim().toUpperCase();
  if (!name) return { costCenter: null, error: 'Enter a cost centre name.' };
  if (!code) return { costCenter: null, error: 'Enter a cost centre code.' };
  if (
    existing.some(
      (item) => item.id !== editing?.id && item.code.toLowerCase() === code.toLowerCase(),
    )
  )
    return { costCenter: null, error: 'That cost centre code is already in use.' };
  const department = departments.find((item) => item.id === form.departmentId);
  if (!department) return { costCenter: null, error: 'Select a department.' };
  const owner = form.ownerId
    ? users.find((item) => item.id === form.ownerId && item.status === 'Active')
    : undefined;
  if (form.ownerId && !owner)
    return { costCenter: null, error: 'Select an active owner or leave the owner unassigned.' };
  return {
    costCenter: {
      ...form,
      id: editing?.id ?? id,
      name,
      code,
      departmentName: department.name,
      ownerName: owner?.name ?? 'Unassigned',
    },
    error: '',
  };
}
