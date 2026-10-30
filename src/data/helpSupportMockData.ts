export type HelpRequestStatus = 'Open' | 'In Progress' | 'Resolved';

export interface HelpSupportRequest {
  id: string;
  subject: string;
  category: string;
  description: string;
  status: HelpRequestStatus;
  createdAt: string;
  requester: string;
  history: string[];
}

export interface HelpSupportDraft {
  subject: string;
  category: string;
  description: string;
  savedAt: string;
}
