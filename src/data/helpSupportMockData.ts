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
  source?: 'demo' | 'api';
}

export interface HelpSupportDraft {
  subject: string;
  category: string;
  description: string;
  savedAt: string;
}

export const helpTopics: HelpTopic[] = [
  { id: 'approval-limits', title: 'Approval limits and delegation', resources: '6 articles · 2 videos', badge: 'Popular', details: ['Review the approval limit assigned to your role.', 'Set a delegate when you will be away.', 'Delegated approvals remain subject to the same limits.'] },
  { id: 'budget-validation', title: 'Budget validation and exceptions', resources: '4 articles · 1 checklist', badge: 'New', details: ['Confirm the budget period and cost centre before submitting.', 'Returned requests include the reason for the budget exception.', 'Contact Finance when the allocation shown does not match your approved budget.'] },
  { id: 'purchase-order-routing', title: 'Purchase order routing and closure', resources: '5 articles · 1 policy note', badge: 'Reference', details: ['Purchase orders are created after the required approvals.', 'Record delivery evidence against the active order version.', 'Closed orders remain available in the request history.'] },
  { id: 'audit-trail', title: 'Audit trail and approval history', resources: '3 articles · 1 guide', badge: 'Compliance', details: ['Approval decisions and comments are recorded in the request history.', 'Use the history view to review previous versions and decisions.', 'Download records only when your role allows it.'] },
];
export const helpFaqs: HelpFaq[] = [
  { id: 'faq-escalate', question: 'How do I escalate a request above my approval limit?', answer: 'Submit the request through the normal workflow. The system routes it to the next authorized approver; do not split a request to bypass an approval limit.' },
  { id: 'faq-delegate', question: 'Can I approve a request if the budget code is partially depleted?', answer: 'Check the available balance and commitment details first. If the request exceeds the balance, ask Finance to confirm the allocation before approval.' },
  { id: 'faq-returned', question: 'What happens when a request is returned to the requester?', answer: 'The requester receives the return reason and can update and resubmit the request. The new submission appears in your approval queue.' },
  { id: 'faq-audit', question: 'Where can I download a preserved audit trail for finance review?', answer: 'Open the request details and review its history. Available exports depend on your role permissions.' },
  { id: 'faq-order', question: 'Who creates or amends a purchase order?', answer: 'Procurement manages order creation and version amendments. Department Heads can monitor assigned orders and delivery evidence.' },
  { id: 'faq-budget', question: 'Why is a budget request marked as pending validation?', answer: 'Finance may need to confirm the budget period, cost centre, or available balance before the request can continue.' },
];
export const helpContactChannels = [
  { id: 'message', title: 'Message support', description: 'See your support request history', response: '2h', icon: 'message' as const },
  { id: 'phone', title: 'Phone support', description: 'For urgent policy questions', response: '15m', icon: 'phone' as const },
  { id: 'email', title: 'Email support', description: 'For detailed ticket questions', response: '4h', icon: 'email' as const },
  { id: 'callback', title: 'Schedule a callback', description: 'Select a convenient time', response: '1d', icon: 'callback' as const },
];

export const demoHelpRequests: HelpSupportRequest[] = [
  { id: 'GH-SUP-2048', subject: 'Budget validation exception', category: 'Budget validation', description: 'Please review the budget validation message on my department request.', status: 'In Progress', createdAt: '2026-10-20T08:15:00+03:00', requester: 'Angela Tendo', history: ['Submitted · 20 Oct 2026', 'Support update · Finance is reviewing the allocation.'] },
  { id: 'GH-SUP-2041', subject: 'Approval delegation setup', category: 'Workflow and delegation', description: 'I need help assigning a temporary delegate for the next review period.', status: 'Awaiting Response', createdAt: '2026-10-17T10:30:00+03:00', requester: 'Angela Tendo', history: ['Submitted · 17 Oct 2026'] },
  { id: 'GH-SUP-2036', subject: 'Purchase order receipt evidence', category: 'Purchase orders', description: 'Where should the store manager attach a partial receipt checklist?', status: 'Resolved', createdAt: '2026-10-12T13:45:00+03:00', requester: 'Angela Tendo', history: ['Submitted · 12 Oct 2026', 'Support update · Attach the checklist from the purchase order details page.', 'Resolved · 13 Oct 2026'] },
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
