import { useEffect, useState } from 'react';
import { dashboardDataSource } from '../api/dataSource';
import type { DashboardData } from '../types';

export function useDashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [days, setDays] = useState(30);
  const [workspaceId, setWorkspaceId] = useState('');
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    setData(null);
    dashboardDataSource
      .load(days, workspaceId, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setData(result);
      })
      .catch((reason) => {
        if (!controller.signal.aborted)
          setError(reason instanceof Error ? reason.message : 'Unable to load workspace data.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    // Cancel obsolete requests when the workspace, period, or mounted view changes.
    return () => controller.abort();
  }, [days, workspaceId, revision]);

  async function assignRole(userId: string, roleId: string) {
    await dashboardDataSource.assignRole(
      userId,
      roleId,
      workspaceId || data?.currentWorkspaceId || '',
    );
    setRevision((current) => current + 1);
  }

  return {
    data,
    loading,
    error,
    days,
    setDays,
    workspaceId,
    setWorkspaceId,
    assignRole,
    reload: () => setRevision((current) => current + 1),
  };
}
