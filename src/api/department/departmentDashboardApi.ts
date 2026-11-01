import { request } from '../client.ts';

export interface Department {
  id: number;
  name: string;
  code: string;
}

export interface DepartmentDashboardRequest {
  id: number;
  title: string;
  status: string;
  requester_id: number;
  current_level_id: number | null;
  created_at: string;
}

export interface DepartmentDashboardBudget {
  department_id: number;
  available: boolean;
  status: 'awaiting_budget_holder' | 'available';
  allocated: string | number | null;
  spent: string | number | null;
  remaining: string | number | null;
  reason: string;
}

export interface DepartmentDashboardActivity {
  id: number;
  actor_id: number | null;
  action: string;
  details: string;
  object_type: string;
  object_id: string;
  created_at: string;
}

export interface DepartmentDashboardResponse {
  department: Department;
  total_requests: number;
  requests_by_status: Record<string, number>;
  requests: DepartmentDashboardRequest[];
  pending_approvals_count: number;
  pending_approvals: DepartmentDashboardRequest[];
  budget: DepartmentDashboardBudget;
  recent_activity: DepartmentDashboardActivity[];
}

export async function getDepartmentDashboard(
  limit = 10,
  signal?: AbortSignal,
): Promise<DepartmentDashboardResponse> {
  const safeLimit = Number.isFinite(limit)
    ? Math.min(100, Math.max(1, Math.trunc(limit)))
    : 10;
  const query = new URLSearchParams({ limit: String(safeLimit) });
  return request<DepartmentDashboardResponse>(`/api/department/dashboard/?${query}`, { signal });
}
