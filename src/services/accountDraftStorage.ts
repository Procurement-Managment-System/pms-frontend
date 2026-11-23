export const accountDraftKeys = {
  payment: 'greenhill.finance.payment-draft',
  departmentHeadHelp: 'greenhill.department-head.help-draft.v1',
  financeBudget: 'greenhill.finance.budget-review-drafts',
} as const;

type DraftKey = (typeof accountDraftKeys)[keyof typeof accountDraftKeys];
type AccountId = string | number | null | undefined;

function scopedKey(key: DraftKey, owner: AccountId): string | null {
  return owner == null || owner === '' ? null : key + '.' + encodeURIComponent(String(owner));
}

export function readAccountDraft(key: DraftKey, owner: AccountId): string | null {
  const accountKey = scopedKey(key, owner);
  try {
    window.localStorage.removeItem(key);
    return accountKey ? window.localStorage.getItem(accountKey) : null;
  } catch {
    return null;
  }
}

export function writeAccountDraft(key: DraftKey, owner: AccountId, value: string): void {
  const accountKey = scopedKey(key, owner);
  if (!accountKey) throw new Error('Sign in to save a draft.');
  window.localStorage.removeItem(key);
  window.localStorage.setItem(accountKey, value);
}

export function clearAccountDraft(key: DraftKey, owner: AccountId): void {
  const accountKey = scopedKey(key, owner);
  try {
    window.localStorage.removeItem(key);
    if (accountKey) window.localStorage.removeItem(accountKey);
  } catch {
    // A browser that blocks storage must still let the user proceed.
  }
}

export function clearAccountDrafts(owner: AccountId): void {
  for (const key of Object.values(accountDraftKeys)) clearAccountDraft(key, owner);
}
