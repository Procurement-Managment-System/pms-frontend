export interface BudgetDepartment {
  id: number;
  name: string;
  code: string;
}

export interface BudgetCommitment {
  id: number;
  reference: string;
  title: string;
  requester: string;
  costCentre: string;
  status: string;
  amount: number;
  date: string;
}

export interface DepartmentBudgetSnapshot {
  department: BudgetDepartment;
  commitments: BudgetCommitment[];
  allocation: number | null;
  allocationUnavailableReason: string;
  costCentreCount: number;
}

export type BudgetMetric = 'allocation' | 'available' | 'commitments' | 'utilization';

export interface RequestBudgetImpactData {
  requestCost: number;
  balanceBefore: number | null;
  balanceAfter: number | null;
  exceedsBalance: boolean;
}
