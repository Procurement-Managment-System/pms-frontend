import { request } from './client.ts';

export interface Department {
  id: number;
  name: string;
  code: string;
}

export interface ReviewerDashboardRequest {
  id: number;
  title: string;
  status: string;
  requester_id: number;
  current_level_id: number | null;
  created_at: string;
}

export interface ReviewerDashboardActivity {
  id: number;
  actor_id: number | null;
  action: string;
  details: string;
  object_type: string;
  object_id: string;
  created_at: string;
}

export interface ReviewerDashboardResponse {
  department: Department | null;
  total_requests: number;
  requests_by_status: Record<string, number>;
  requests_by_type: Record<string, number>;
  requests: ReviewerDashboardRequest[];
  pending_approvals_count: number;
  pending_approvals: ReviewerDashboardRequest[];
  recent_activity: ReviewerDashboardActivity[];
}

export async function getReviewerDashboard(
  limit = 10,
  signal?: AbortSignal,
): Promise<ReviewerDashboardResponse> {
  const safeLimit = Number.isFinite(limit)
    ? Math.min(100, Math.max(1, Math.trunc(limit)))
    : 10;
  const query = new URLSearchParams({ limit: String(safeLimit) });
  return request<ReviewerDashboardResponse>(`/api/reviewer/dashboard/?${query}`, { signal });
}
