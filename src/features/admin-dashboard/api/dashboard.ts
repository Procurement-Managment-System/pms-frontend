import { request } from '../../../api/client';
import { parseDashboard } from './schema';
import { activityApi } from '../../../api/activity';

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
    return Promise.all([
      request<unknown>(`/api/frontend/dashboard/?${query}`, { signal }).then(parseDashboard),
      activityApi.systemSummary(signal).catch(() => null),
    ]).then(([dashboard, systemActivity]) => {
      if (!systemActivity?.available || systemActivity.days !== days) return dashboard;
      return {
        ...dashboard,
        activity: {
          ...dashboard.activity,
          total: systemActivity.total,
          changePercent: systemActivity.change_percent,
          points: systemActivity.series.map((point) => ({
            date: point.date,
            label: new Date(`${point.date}T00:00:00`).toLocaleDateString('en-US', {
              month: 'short',
              day: '2-digit',
            }),
            value: point.count,
          })),
        },
      };
    });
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
