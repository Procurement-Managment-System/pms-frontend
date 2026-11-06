import type { AdminConfigurationChange } from '../api/settings/systemSettings.ts';

type SummaryInput = {
  schools: readonly { departments: readonly unknown[] }[];
  records: Readonly<Record<string, readonly unknown[]>>;
  changes: readonly Pick<AdminConfigurationChange, 'status'>[];
};

export function adminDashboardSummary(data: SummaryInput) {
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
