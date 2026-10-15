import { request } from './client';
import { parseDashboard } from './schema';

// Uses the backend's authenticated administration endpoints.
export const dashboardApi = {
  load(
    days: number,
    workspaceId: string,
    signal: AbortSignal,
    range?: { from: string; to: string },
  ) {
    const query = new URLSearchParams({ days: String(days) });
    if (range) {
      query.set('from', range.from);
      query.set('to', range.to);
    }
    if (workspaceId) query.set('workspaceId', workspaceId);
    return request<unknown>(`/api/frontend/dashboard/?${query}`, { signal }).then(parseDashboard);
  },
  async assignRole(userId: string, roleId: string, workspaceId: string) {
    const result = await request<{ success: boolean }>(
      `/api/frontend/staff/${encodeURIComponent(userId)}/role/`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roleId, workspaceId }),
      },
    );
    if (result.success !== true)
      throw new Error('The role assignment was not confirmed by the server.');
  },
};
