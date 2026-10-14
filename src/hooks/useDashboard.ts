import { useEffect, useState } from 'react';
import { dashboardDataSource } from '../api/dataSource';
import type { DashboardData } from '../types';

export function useDashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [requestState, setRequestState] = useState<{ key: string; error: string } | null>(null);
  const [days, setDays] = useState(30);
  const [workspaceId, setWorkspaceId] = useState('');
  const [revision, setRevision] = useState(0);
  const requestKey = JSON.stringify([days, workspaceId, revision]);
  const loading = requestState?.key !== requestKey;
  const error = loading ? '' : requestState.error;

  useEffect(() => {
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
    // Cancel obsolete requests when the workspace, period, or mounted view changes.
    return () => controller.abort();
  }, [days, workspaceId, requestKey]);

  async function assignRole(userId: string, roleId: string) {
    await dashboardDataSource.assignRole(
      userId,
      roleId,
      workspaceId || data?.currentWorkspaceId || '',
    );
    setRevision((current) => current + 1);
  }

  return {
    data: loading || error ? null : data,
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
