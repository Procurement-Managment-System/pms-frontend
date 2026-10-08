import { request } from './client';
import { parseDashboard } from './schema';

// Proposed contract: update this adapter to match the existing backend when supplied.
export const dashboardApi = {
  load(days: number, workspaceId: string, signal: AbortSignal) {
    const query = new URLSearchParams({ days: String(days) });
    if (workspaceId) query.set('workspaceId', workspaceId);
    return request<unknown>(`/admin/dashboard?${query}`, { signal }).then(parseDashboard);
  },
  async assignRole(userId: string, roleId: string, workspaceId: string) {
    const result = await request<{ success: boolean }>(
      `/admin/users/${encodeURIComponent(userId)}/role`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roleId, workspaceId }),
      },
    );
    if (result.success !== true)
      throw new Error('The role assignment was not confirmed by the server.');
  },
};
