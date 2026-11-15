export interface FinanceBudgetDraft {
  id: string;
  requestId: string;
  title: string;
  requester: string;
  amount: number | null;
  department: string;
  budgetLine: string;
  financialYear: string;
  period: string;
  savedAt: string;
}

const storageKey = 'greenhill.finance.budget-review-drafts';
const changedEvent = 'greenhill:finance-budget-drafts-changed';

export function listFinanceBudgetDrafts(): FinanceBudgetDraft[] {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(storageKey) ?? '[]');
    return Array.isArray(value) ? value as FinanceBudgetDraft[] : [];
  } catch {
    return [];
  }
}

export function saveFinanceBudgetDraft(draft: Omit<FinanceBudgetDraft, 'id' | 'savedAt'>): FinanceBudgetDraft {
  const saved: FinanceBudgetDraft = { ...draft, id: `${draft.requestId}-${Date.now()}`, savedAt: new Date().toISOString() };
  const drafts = [saved, ...listFinanceBudgetDrafts().filter((item) => item.requestId !== draft.requestId)];
  window.localStorage.setItem(storageKey, JSON.stringify(drafts));
  window.dispatchEvent(new Event(changedEvent));
  return saved;
}

export function deleteFinanceBudgetDraft(id: string): void {
  window.localStorage.setItem(storageKey, JSON.stringify(listFinanceBudgetDrafts().filter((draft) => draft.id !== id)));
  window.dispatchEvent(new Event(changedEvent));
}

export { changedEvent as financeBudgetDraftsChangedEvent };
