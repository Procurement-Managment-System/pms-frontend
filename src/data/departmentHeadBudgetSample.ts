import type { DepartmentBudgetSnapshot } from '../api/budgets/budgetTypes.ts';

// Local preview figures are used when a live Department Head budget is unavailable.
export const departmentHeadBudgetSample: DepartmentBudgetSnapshot = {
  department: { id: 4, name: 'Information Technology', code: 'IT' },
  allocation: 50000000,
  committed: 0,
  allocationUnavailableReason: '',
  costCentreCount: 4,
  financialYear: null,
  allocations: [],
  commitments: [
    { id: 2601, reference: 'GHP-2601', title: 'Teaching laptops', requester: 'Angela Tendo', costCentre: 'ICT-01', status: 'Pending', amount: 12500000, date: '2026-03-12' },
    { id: 2602, reference: 'GHP-2602', title: 'Network switches', requester: 'Sarah Namusoke', costCentre: 'NET-02', status: 'Approved', amount: 8000000, date: '2026-03-11' },
    { id: 2603, reference: 'GHP-2603', title: 'Display monitors', requester: 'Angela Tendo', costCentre: 'ICT-01', status: 'Pending', amount: 6000000, date: '2026-02-24' },
  ],
};
