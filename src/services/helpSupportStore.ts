import { accountDraftKeys, clearAccountDraft, readAccountDraft, writeAccountDraft } from './accountDraftStorage.ts';
import type { HelpSupportDraft } from '../data/helpSupportMockData.ts';

const draftKey = accountDraftKeys.departmentHeadHelp;

export function readHelpDraft(owner: string | undefined): HelpSupportDraft | null {
  try {
    const value: unknown = JSON.parse(readAccountDraft(draftKey, owner) ?? 'null');
    if (!value || typeof value !== 'object') return null;
    const draft = value as Partial<HelpSupportDraft>;
    if (typeof draft.subject !== 'string' || typeof draft.category !== 'string' || typeof draft.description !== 'string') return null;
    return { subject: draft.subject, category: draft.category, description: draft.description, savedAt: draft.savedAt ?? '' };
  } catch {
    return null;
  }
}

export function writeHelpDraft(owner: string | undefined, draft: HelpSupportDraft | null) {
  try {
    if (draft) writeAccountDraft(draftKey, owner, JSON.stringify(draft));
    else clearAccountDraft(draftKey, owner);
    return true;
  } catch {
    // Draft remains available in the form for the current session.
    return false;
  }
}


