// Navigation labels from the approved admin screen design.
export const referenceSections = [
  {
    id: 'organisation',
    label: 'Organisation setup',
    icon: 'building',
    description: 'Set up campuses, schools, shops and shared departments for procurement.',
    tabs: [
      'Schools & departments',
    ],
  },
  {
    id: 'budgets',
    label: 'Budget setup',
    icon: 'wallet',
    description: 'Set financial periods and the school-wide budget policy.',
    tabs: ['Financial years', 'Budget controls'],
  },
  {
    id: 'policies',
    label: 'Procurement configuration',
    icon: 'sliders',
    description: 'Define how purchases move from a request to a compliant commitment.',
    tabs: ['Purchase rules', 'Catalogue & categories', 'Approval matrix', 'Performance'],
  },
  {
    id: 'services',
    label: 'System services',
    icon: 'server',
    description: 'Manage the services that keep procurement connected and accountable.',
    tabs: ['SAGE integration', 'Document templates', 'Archive & retention'],
  },
  {
    id: 'changes',
    label: 'Change control',
    icon: 'history',
    description: 'Review proposed configuration changes before they take effect.',
    tabs: ['Change requests', 'Audit trail', 'Compliance controls'],
  },
  {
    id: 'access',
    label: 'Users, roles & permissions',
    icon: 'shield',
    description: 'View identity references supplied by the shared authentication system.',
    tabs: ['Role references', 'User references', 'Permissions'],
  },
] as const;

// Navigation groups only. Rule rows always come from the existing workspace API.
export const procurementSteps = [
  {
    id: 'request',
    name: 'Request & evidence',
    description: 'Rules for submitting a request and the information it must include.',
    groups: [
      { tab: 'Requisition controls', name: 'Request requirements' },
      { tab: 'Purchasing policies', name: 'General purchasing rules' },
      { tab: 'Catalogue rules', name: 'Catalogue rules' },
    ],
  },
  {
    id: 'approval',
    name: 'Approval workflow',
    description:
      'Approval levels, review boards, delegation, escalation and exceptional purchases.',
    groups: [
      { tab: 'Approval levels', name: 'Approval levels' },
      { tab: 'Evaluation boards', name: 'Evaluation boards' },
      { tab: 'Delegation', name: 'Delegation' },
      { tab: 'Escalation', name: 'Escalation' },
      { tab: 'Emergency & exceptions', name: 'Emergency & exceptions' },
    ],
  },
  {
    id: 'sourcing',
    name: 'Sourcing',
    description: 'How suppliers are selected, compared and qualified.',
    groups: [
      { tab: 'Qualification', name: 'Supplier qualification' },
      { tab: 'Evaluation criteria', name: 'Evaluation criteria' },
      { tab: 'Sourcing thresholds', name: 'Sourcing thresholds' },
    ],
  },
  {
    id: 'contracts',
    name: 'Contracts',
    description: 'Requirements for contracts before commitments are made.',
    groups: [{ tab: 'Contracts', name: 'Contract rules' }],
  },
  {
    id: 'orders',
    name: 'Orders & receipts',
    description: 'Rules for placing orders and recording receipt of goods or services.',
    groups: [{ tab: 'Purchase orders & receipts', name: 'Order & receipt rules' }],
  },
] as const;

export const configurationTabLabel = (tab: string) =>
  tab === 'Performance'
    ? 'Supplier performance'
    : tab === 'Schools & departments'
      ? 'Organisations'
      : tab === 'Financial years'
        ? 'Financial years & school budgets'
        : tab === 'Budget controls'
          ? 'Budget policy'
          : tab;
