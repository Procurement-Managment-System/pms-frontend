import { useCallback, useEffect, useState } from 'react';
import { ApiError } from '../../../api/client.ts';
import { budgetsApi, type DepartmentBudgetSnapshot } from '../../../api/budgets/budgets.ts';

export function useDepartmentBudget(
  financialYear?: number | string,
  includeCommitments = true,
  departmentId?: number,
) {
  const [data, setData] = useState<DepartmentBudgetSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<{ status?: number; message: string } | null>(null);
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((value) => value + 1), []);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError(null);
    void budgetsApi.getDepartmentBudget(controller.signal, financialYear, false, departmentId, includeCommitments)
      .then((snapshot) => { if (!controller.signal.aborted) setData(snapshot); })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) {
          const apiError = reason instanceof ApiError ? reason : null;
          setError({ status: apiError?.status, message: reason instanceof Error ? reason.message : 'Budget details could not be loaded.' });
        }
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [departmentId, financialYear, includeCommitments, version]);
  return { data, loading, error, reload };
}
