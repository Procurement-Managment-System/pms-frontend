import type { BudgetCommitment, DepartmentBudgetSnapshot } from '../api/budgets/budgetTypes.ts';

/** Static preview data for the Department Head budget pages while budget APIs are disconnected. */
export const departmentHeadBudgetSample: DepartmentBudgetSnapshot = {
  department: { id: 1, name: 'Information Technology', code: 'IT' },
  allocation: 125_000_000,
  allocationUnavailableReason: '',
  costCentreCount: 2,
  commitments: [
    {
      id: 2601,
      reference: 'GHP-2601',
      title: 'Teaching laptops',
      requester: 'Angela Tendo',
      costCentre: 'IT Equipment',
      status: 'APPROVED',
      amount: 12_500_000,
      date: '2026-03-12',
    },
    {
      id: 2602,
      reference: 'GHP-2602',
      title: 'Network switches',
      requester: 'Daniel Okello',
      costCentre: 'Network Infrastructure',
      status: 'SUBMITTED',
      amount: 8_000_000,
      date: '2026-03-11',
    },
    {
      id: 2603,
      reference: 'GHP-2603',
      title: 'Display monitors',
      requester: 'Angela Tendo',
      costCentre: 'IT Equipment',
      status: 'APPROVED',
      amount: 6_000_000,
      date: '2026-02-24',
    },
  ] satisfies BudgetCommitment[],
};
