export interface HelpTopic {
  id: string;
  title: string;
  resources: string;
  badge: string;
  details: string[];
}

export interface HelpFaq {
  id: string;
  question: string;
  answer: string;
}

export type HelpRequestStatus = 'Open' | 'In Progress' | 'Awaiting Response' | 'Resolved' | 'Closed';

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

// Knowledge articles, FAQs, and contact-channel records are empty until supplied by the service.
export const helpTopics: HelpTopic[] = [];
export const helpFaqs: HelpFaq[] = [];
export const helpContactChannels: { id: string; title: string; description: string; response: string; icon: 'message' | 'phone' | 'email' | 'callback' }[] = [];

export const helpRequestCategories = [
  'Budget approvals',
  'Budget validation',
  'Purchase requests',
  'Purchase orders',
  'Supplier management',
  'Workflow and delegation',
  'System access',
  'Other',
];
