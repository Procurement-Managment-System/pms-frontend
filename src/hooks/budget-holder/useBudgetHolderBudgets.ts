import { useCallback, useEffect, useState } from 'react';
import { budgetsApi, type DepartmentBudgetSnapshot } from '../../api/budgets/budgets.ts';

const emptyBudgets: DepartmentBudgetSnapshot[] = [];

export function useBudgetHolderBudgets(financialYear?: number, budgetPeriod?: string) {
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<{
    financialYear?: number;
    budgetPeriod?: string;
    revision: number;
    budgets: DepartmentBudgetSnapshot[];
    error: string;
  }>();
  const loading = !result || result.financialYear !== financialYear ||
    result.budgetPeriod !== budgetPeriod || result.revision !== revision;

  useEffect(() => {
    const controller = new AbortController();
    const scope = { financialYear, budgetPeriod, revision };

    void budgetsApi.getAssignedDepartmentBudgets(controller.signal, financialYear, budgetPeriod)
      .then((budgets) => {
        if (!controller.signal.aborted) setResult({ ...scope, budgets, error: '' });
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) {
          setResult({
            ...scope,
            budgets: [],
            error: reason instanceof Error ? reason.message : 'Assigned budgets could not be loaded.',
          });
        }
      });
    return () => controller.abort();
  }, [budgetPeriod, financialYear, revision]);

  useEffect(() => {
    const changed = (event: Event) => {
      const path = (event as CustomEvent<{ path?: string }>).detail?.path ?? '';
      if (['/api/cost-centers/', '/api/requisitions/', '/api/budget-items/', '/api/budget-submissions/'].some((prefix) => path.startsWith(prefix))) {
        setRevision((value) => value + 1);
      }
    };
    window.addEventListener('greenhill:records-changed', changed);
    return () => window.removeEventListener('greenhill:records-changed', changed);
  }, []);

  const retry = useCallback(() => setRevision((value) => value + 1), []);

  return { budgets: result?.budgets ?? emptyBudgets, loading, error: loading ? '' : result.error, retry };
}
