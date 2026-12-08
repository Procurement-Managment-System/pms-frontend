import { useCallback, useEffect, useState } from 'react';
import { ApiError } from '../../../api/client.ts';
import { budgetsApi, type DepartmentBudgetSnapshot } from '../../../api/budgets/budgets.ts';

export function useDepartmentBudget(
  financialYear?: number | string,
  includeCommitments = true,
  departmentId?: number,
) {
  const [data, setData] = useState<DepartmentBudgetSnapshot | null>(null);
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState<{
    financialYear?: number | string;
    includeCommitments: boolean;
    departmentId?: number;
    version: number;
    error: { status?: number; message: string } | null;
  }>();
  const loading = !result || result.financialYear !== financialYear ||
    result.includeCommitments !== includeCommitments || result.departmentId !== departmentId ||
    result.version !== version;
  const reload = useCallback(() => setVersion((value) => value + 1), []);
  useEffect(() => {
    const controller = new AbortController();
    const scope = { financialYear, includeCommitments, departmentId, version };
    void budgetsApi.getDepartmentBudget(controller.signal, financialYear, false, departmentId, includeCommitments)
      .then((snapshot) => {
        if (controller.signal.aborted) return;
        setData(snapshot);
        setResult({ ...scope, error: null });
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) {
          const apiError = reason instanceof ApiError ? reason : null;
          setResult({
            ...scope,
            error: {
              status: apiError?.status,
              message: reason instanceof Error ? reason.message : 'Budget details could not be loaded.',
            },
          });
        }
      });
    return () => controller.abort();
  }, [departmentId, financialYear, includeCommitments, version]);
  return { data, loading, error: loading ? null : result.error, reload };
}
