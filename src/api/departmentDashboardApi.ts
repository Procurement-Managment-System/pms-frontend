
import { request } from './client.ts';

export interface DepartmentDashboardDepartment {
  id: number;
  name: string;
  code: string;
}

export interface DepartmentDashboardRequest {
  id: number;
  title: string;
  status: string;
  requester_id: number | null;
  current_level_id: number | null;
  created_at: string;
}

export interface DepartmentDashboardBudget {
  department_id: number;
  available: boolean;
  status: string;
  allocated: string | number | null;
  spent: string | number | null;
  remaining: string | number | null;
  reason: string | null;
}

export interface DepartmentDashboardActivity {
  actor_id: number | null;
  action: string;
  details: string | null;
  object_type: string | null;
  object_id: number | null;
  timestamp: string;
}

export interface DepartmentDashboardResponse {
  department: DepartmentDashboardDepartment;
  total_requests: number;
  requests_by_status: Record<string, number>;
  requests: DepartmentDashboardRequest[];
  pending_approvals_count: number;
  pending_approvals: DepartmentDashboardRequest[];
  budget: DepartmentDashboardBudget;
  recent_activity: DepartmentDashboardActivity[];
}

export const departmentDashboardApi = {
  getDashboard(limit = 10) {
    const safeLimit = Math.min(100, Math.max(1, limit));

    return request<DepartmentDashboardResponse>(
      `/api/department/dashboard/?limit=${safeLimit}`
    );
  },
};
