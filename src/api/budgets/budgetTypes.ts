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
  amount: number | null;
  date: string;
}

export interface DepartmentBudgetSnapshot {
  department: BudgetDepartment;
  commitments: BudgetCommitment[];
  committed: number;
  commitmentsUnavailable?: boolean;
  allocation: number | null;
  allocationUnavailableReason: string;
  costCentreCount: number;
  pending?: number;
  spent?: number | null;
  available?: number | null;
  utilizationPercent?: number | null;
  financialYear?: { id: number; name: string; start_date: string; end_date: string; is_closed: boolean } | null;
  availableYears?: { id: number; name: string }[];
  costCenters?: {
    id: number;
    code: string;
    name: string;
    description?: string;
    allocated: number;
    lines: { id: number; code: string; name: string; gl_code: string; amount: number }[];
  }[];
  allocations: { id: number; cost_center_id: number; cost_center: string; cost_center_code: string; amount: number }[];
}

export interface BudgetAllocationInput {
  cost_center: number;
  financial_year: number;
  amount: number;
}

export interface BudgetAllocationRecord extends BudgetAllocationInput {
  id: number;
}

export interface FinancialYearRecord {
  id: number;
  name: string;
  start_date: string;
  end_date: string;
  is_closed: boolean;
}

export type BudgetMetric = 'allocation' | 'available' | 'commitments' | 'utilization';

export interface RequestBudgetImpactData {
  requestCost: number;
  balanceBefore: number | null;
  balanceAfter: number | null;
  exceedsBalance: boolean;
}
