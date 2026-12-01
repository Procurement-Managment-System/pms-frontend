import { useEffect, useState } from 'react';
import { dashboardDataSource } from '../../api/admin-dashboard/dataSource.ts';
import type { DashboardData } from '../../types';

export function useDashboard(enabled = true) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [requestState, setRequestState] = useState<{ key: string; error: string } | null>(null);
  const days = 30;
  const workspaceId = '';
  const [revision, setRevision] = useState(0);
  const requestKey = String(revision);
  const loading = enabled && requestState?.key !== requestKey;
  const error = !enabled || loading ? '' : (requestState?.error ?? '');

  useEffect(() => {
    if (!enabled) return;
    const recordsChanged = (event: Event) => {
      const path = (event as CustomEvent<{ path?: string }>).detail?.path ?? '';
      if (path === '/api/configuration/workspace/' ||
          path.startsWith('/api/frontend/staff/') || path.startsWith('/api/users/') ||
          path.startsWith('/api/user-organisation-assignments/'))
        setRevision((current) => current + 1);
    };
    const refresh = () => setRevision((current) => current + 1);
    window.addEventListener('greenhill:records-changed', recordsChanged);
    window.addEventListener('focus', refresh);
    return () => {
      window.removeEventListener('greenhill:records-changed', recordsChanged);
      window.removeEventListener('focus', refresh);
    };
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    dashboardDataSource
      .load(days, workspaceId, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) {
          setData(result);
          setRequestState({ key: requestKey, error: '' });
        }
      })
      .catch((reason) => {
        if (!controller.signal.aborted)
          setRequestState({
            key: requestKey,
            error: reason instanceof Error ? reason.message : 'Unable to load workspace data.',
          });
      });
    // Cancel obsolete requests when the dashboard refreshes or its mounted view changes.
    return () => controller.abort();
  }, [days, workspaceId, requestKey, enabled]);

  async function assignRole(userId: string, roleId: string) {
    await dashboardDataSource.assignRole(
      userId,
      roleId,
      data?.currentWorkspaceId || '',
    );
    setRevision((current) => current + 1);
  }

  return {
    data: !enabled || error ? null : data,
    loading,
    error,
    days,
    assignRole,
    reload: () => setRevision((current) => current + 1),
  };
}
