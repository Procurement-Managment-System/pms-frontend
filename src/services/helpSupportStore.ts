import type { HelpSupportDraft } from '../data/helpSupportMockData.ts';

const draftKey = 'greenhill.department-head.help-draft.v1';

export function readHelpDraft(): HelpSupportDraft | null {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(draftKey) ?? 'null');
    if (!value || typeof value !== 'object') return null;
    const draft = value as Partial<HelpSupportDraft>;
    if (typeof draft.subject !== 'string' || typeof draft.category !== 'string' || typeof draft.description !== 'string') return null;
    return { subject: draft.subject, category: draft.category, description: draft.description, savedAt: draft.savedAt ?? '' };
  } catch {
    return null;
  }
}

export function writeHelpDraft(draft: HelpSupportDraft | null) {
  try {
    if (draft) window.localStorage.setItem(draftKey, JSON.stringify(draft));
    else window.localStorage.removeItem(draftKey);
    return true;
  } catch {
    // Draft remains available in the form for the current session.
    return false;
  }
}


