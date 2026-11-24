import { useCallback, useEffect, useState } from 'react';
import { budgetsApi, type DepartmentBudgetSnapshot } from '../../api/budgets/budgets.ts';

export function useBudgetHolderBudgets(financialYear?: number, budgetPeriod?: string) {
  const [budgets, setBudgets] = useState<DepartmentBudgetSnapshot[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    budgetsApi.getAssignedDepartmentBudgets(controller.signal, financialYear, budgetPeriod)
      .then((value) => { if (!controller.signal.aborted) setBudgets(value); })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) {
          setBudgets([]);
          setError(reason instanceof Error ? reason.message : 'Assigned budgets could not be loaded.');
        }
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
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

  return { budgets, loading, error, retry };
}
