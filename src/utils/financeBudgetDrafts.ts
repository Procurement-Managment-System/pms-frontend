import { accountDraftKeys, readAccountDraft, writeAccountDraft } from '../services/accountDraftStorage.ts';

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

const storageKey = accountDraftKeys.financeBudget;
const changedEvent = 'greenhill:finance-budget-drafts-changed';

export function listFinanceBudgetDrafts(owner: string | undefined): FinanceBudgetDraft[] {
  try {
    const value: unknown = JSON.parse(readAccountDraft(storageKey, owner) ?? '[]');
    return Array.isArray(value) ? value as FinanceBudgetDraft[] : [];
  } catch {
    return [];
  }
}

export function saveFinanceBudgetDraft(owner: string | undefined, draft: Omit<FinanceBudgetDraft, 'id' | 'savedAt'>): FinanceBudgetDraft {
  const saved: FinanceBudgetDraft = { ...draft, id: `${draft.requestId}-${Date.now()}`, savedAt: new Date().toISOString() };
  const drafts = [saved, ...listFinanceBudgetDrafts(owner).filter((item) => item.requestId !== draft.requestId)];
  writeAccountDraft(storageKey, owner, JSON.stringify(drafts));
  window.dispatchEvent(new Event(changedEvent));
  return saved;
}

export function deleteFinanceBudgetDraft(owner: string | undefined, id: string): void {
  writeAccountDraft(storageKey, owner, JSON.stringify(listFinanceBudgetDrafts(owner).filter((draft) => draft.id !== id)));
  window.dispatchEvent(new Event(changedEvent));
}

export { changedEvent as financeBudgetDraftsChangedEvent };
