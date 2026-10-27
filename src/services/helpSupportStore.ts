import type { HelpSupportDraft, HelpSupportRequest } from '../data/helpSupportMockData.ts';

const requestsKey = 'greenhill.department-head.help-requests.v1';
const draftKey = 'greenhill.department-head.help-draft.v1';
const callbackKey = 'greenhill.department-head.help-callbacks.v1';

export function readHelpRequests() {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(requestsKey) ?? 'null');
    return Array.isArray(value) ? (value as HelpSupportRequest[]) : [];
  } catch {
    return [];
  }
}

export function writeHelpRequests(requests: HelpSupportRequest[]) {
  try {
    window.localStorage.setItem(requestsKey, JSON.stringify(requests));
  } catch {
    // Keep the page usable when browser storage is disabled.
  }
}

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
  } catch {
    // Draft remains available in the form for the current session.
  }
}

export function saveCallbackRequest(date: string, time: string) {
  try {
    const current: unknown = JSON.parse(window.localStorage.getItem(callbackKey) ?? '[]');
    const callbacks: unknown[] = Array.isArray(current) ? current : [];
    window.localStorage.setItem(callbackKey, JSON.stringify([...callbacks, { date, time, createdAt: new Date().toISOString() }]));
  } catch {
    // The page confirms the local demonstration action even if storage is unavailable.
  }
}
