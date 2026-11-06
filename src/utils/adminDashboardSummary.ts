import type { AdminWorkspace } from '../api/settings/systemSettings.ts';

export function adminDashboardSummary(data: Pick<AdminWorkspace, 'schools' | 'records' | 'changes'>) {
  return {
    organisation: [
      { label: 'Schools', value: data.schools.length },
      { label: 'Departments', value: data.schools.reduce((sum, school) => sum + school.departments.length, 0) },
      ...['Cost centres', 'Financial years', 'Budget lines', 'Budget controls'].map((label) => ({
        label,
        value: data.records[label]?.length ?? 0,
      })),
    ],
    reviews: (['Draft', 'Pending review', 'Approved', 'Rejected'] as const).map((status) => ({
      label: status,
      tooltipLabel: status,
      value: data.changes.filter((change) => change.status === status).length,
    })),
  };
}
