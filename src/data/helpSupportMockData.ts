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
  source: 'demo' | 'api';
}

export interface HelpSupportDraft {
  subject: string;
  category: string;
  description: string;
  savedAt: string;
}

export const helpTopics: HelpTopic[] = [
  {
    id: 'approval-limits',
    title: 'Approval limits and delegation',
    resources: '6 articles · 2 videos',
    badge: 'Popular',
    details: [
      'Check your assigned approval queue to see requests currently routed to you.',
      'For requests outside your assigned authority, use the workflow escalation option or contact your department administrator. This is demonstration guidance; follow your approved local procedure.',
      'Delegated access and its effective dates are shown in the delegation workspace when available.',
    ],
  },
  {
    id: 'budget-validation',
    title: 'Budget validation and exceptions',
    resources: '4 articles · 1 checklist',
    badge: 'New',
    details: [
      'Review the budget code and available balance shown on the request before taking action.',
      'If a validation warning appears, record the request reference and the message shown, then contact support for guidance.',
      'These steps are illustrative and do not replace your organization’s approved budget policy.',
    ],
  },
  {
    id: 'purchase-order-routing',
    title: 'Purchase order routing and closure',
    resources: '5 articles · 1 policy note',
    badge: 'Reference',
    details: [
      'Use Purchase Orders to review order lifecycle, receipts, and finance exchange status.',
      'Receipt evidence is maintained by the responsible receiving role. Contact that role if a receipt needs correction.',
      'This topic is demonstration content pending confirmation against current procurement procedures.',
    ],
  },
  {
    id: 'audit-history',
    title: 'Audit trail and approval history',
    resources: '3 articles · 1 export guide',
    badge: 'Compliance',
    details: [
      'Open a request to review its recorded approval history and available comments.',
      'Use the Reports workspace to locate authorized report records and export options.',
      'If an audit record is unavailable, include the request reference and date range in a support request.',
    ],
  },
];

export const helpFaqs: HelpFaq[] = [
  {
    id: 'escalate-limit',
    question: 'How do I escalate a request above my approval limit?',
    answer: 'Open the request and use the available escalation or return workflow. If those actions are not available, include the request ID in a support request. Your assigned approval policy determines the correct approver.',
  },
  {
    id: 'depleted-budget',
    question: 'Can I approve a request if the budget code is partially depleted?',
    answer: 'Review the balance and any validation warning shown on the request. The page does not determine approval authority; follow the current approved budget policy or ask your finance contact.',
  },
  {
    id: 'returned-request',
    question: 'What happens when a request is returned to the requester?',
    answer: 'The request returns to the requester with the recorded review comment so they can update it. Its status and history remain available in the request details.',
  },
  {
    id: 'audit-trail',
    question: 'Where can I download a preserved audit trail for finance review?',
    answer: 'Check Reports for available, authorized report records and export actions. If the report you need is not listed, submit a support request with the request reference and reporting period.',
  },
  {
    id: 'track-support',
    question: 'How do I check the progress of a submitted support request?',
    answer: 'Use Track Requests on this page. Select a request to see its category, current status, submission date, and available update history.',
  },
  {
    id: 'save-draft',
    question: 'Can I save a support request before submitting it?',
    answer: 'Yes. Save Draft stores the current subject, category, and description in this browser. It remains separate from submitted requests and can be resumed from the form.',
  },
];

export const demoHelpRequests: HelpSupportRequest[] = [
  {
    id: 'GH-SUP-2048',
    subject: 'Budget validation exception on GHP-2602',
    category: 'Budget validation',
    description: 'The request shows a budget validation message. Please help me understand which details need review.',
    status: 'Awaiting Response',
    createdAt: '2026-03-18T09:30:00+03:00',
    requester: 'Angella Tendo',
    history: ['Request submitted · 18 Mar 2026', 'Support team response pending'],
    source: 'demo',
  },
  {
    id: 'GH-SUP-2041',
    subject: 'Approval delegation access',
    category: 'Workflow and delegation',
    description: 'I need help confirming which requests are available through my delegated approval queue.',
    status: 'In Progress',
    createdAt: '2026-03-16T14:10:00+03:00',
    requester: 'Angella Tendo',
    history: ['Request submitted · 16 Mar 2026', 'Support review started · 17 Mar 2026'],
    source: 'demo',
  },
  {
    id: 'GH-SUP-2036',
    subject: 'Finding a purchase request audit history',
    category: 'Purchase requests',
    description: 'Please point me to the approval history and export for a request from this month.',
    status: 'Open',
    createdAt: '2026-03-14T11:45:00+03:00',
    requester: 'Angella Tendo',
    history: ['Request submitted · 14 Mar 2026'],
    source: 'demo',
  },
];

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

export const helpContactChannels = [
  { id: 'message', title: 'Message support', description: 'Best for quick policy checks', response: '2h', icon: 'message' },
  { id: 'phone', title: 'Phone support', description: 'Fastest for urgent budget issues', response: '15m', icon: 'phone' },
  { id: 'email', title: 'Email support', description: 'Best for detailed ticket questions', response: '4h', icon: 'email' },
  { id: 'callback', title: 'Schedule a callback', description: 'Best for complex budget or workflow questions', response: '1d', icon: 'callback' },
] as const;
