import { useEffect, useState } from 'react';
import { ApiError } from '../../../api/client.ts';
import { budgetsApi, type DepartmentBudgetSnapshot, type RequestBudgetImpactData } from '../../../api/budgets/budgets.ts';
import { availableBalance, requestTotal } from '../../../utils/budgets/budgetCalculations.ts';

export function useRequestBudgetImpact(items: { unit_price: string | number | null; quantity: number }[]) {
  const [data, setData] = useState<{ snapshot: DepartmentBudgetSnapshot; impact: RequestBudgetImpactData } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<{ status?: number; message: string } | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError(null);
    void budgetsApi.getDepartmentBudget(controller.signal)
      .then((snapshot) => {
        const total = requestTotal(items);
        const balanceBefore = snapshot.available ?? (snapshot.spent == null
          ? null
          : availableBalance(snapshot.allocation, (snapshot.committed ?? 0) + snapshot.spent));
        const balanceAfter = balanceBefore === null ? null : balanceBefore - total;
        setData({ snapshot, impact: { requestCost: total, balanceBefore, balanceAfter, exceedsBalance: balanceAfter !== null && balanceAfter < 0 } });
      })
      .catch((reason: unknown) => {
        if (controller.signal.aborted) return;
        const apiError = reason instanceof ApiError ? reason : null;
        setError({ status: apiError?.status, message: reason instanceof Error ? reason.message : 'Budget impact could not be loaded.' });
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [items]);
  return { data, loading, error };
}
