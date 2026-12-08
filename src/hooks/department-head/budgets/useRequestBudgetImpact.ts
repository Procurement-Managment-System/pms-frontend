import { budgetsApi, type DepartmentBudgetSnapshot, type RequestBudgetImpactData } from '../../../api/budgets/budgets.ts';
import { availableBalance, requestTotal } from '../../../utils/budgets/budgetCalculations.ts';
import { useRequestResult } from '../../useRequestResult.ts';

const loadDepartmentBudget = (signal: AbortSignal) => budgetsApi.getDepartmentBudget(signal);

export function useRequestBudgetImpact(items: { unit_price: string | number | null; quantity: number }[]) {
  const { data: snapshot, loading, error: message } = useRequestResult(
    loadDepartmentBudget,
    'Budget impact could not be loaded.',
  );
  const total = requestTotal(items);
  const balanceBefore = snapshot?.available ?? (snapshot?.spent == null
    ? null
    : availableBalance(snapshot.allocation, (snapshot.committed ?? 0) + snapshot.spent));
  const balanceAfter = balanceBefore === null ? null : balanceBefore - total;
  const data = snapshot ? { snapshot, impact: { requestCost: total, balanceBefore, balanceAfter, exceedsBalance: balanceAfter !== null && balanceAfter < 0 } } satisfies { snapshot: DepartmentBudgetSnapshot; impact: RequestBudgetImpactData } : null;
  const error = message ? { status: undefined, message } : null;
  return { data, loading, error };
}
