// Navigation labels from the approved admin screen design.
export const referenceSections = [
  {
    id: 'organisation',
    label: 'Organisation & budgets',
    icon: 'building',
    description: 'Connect schools, departments and funding to the rules that govern spend.',
    tabs: [
      'Schools & departments',
      'Cost centres',
      'Financial years',
      'Budget lines',
      'Budget controls',
    ],
  },
  {
    id: 'policies',
    label: 'Procurement configuration',
    icon: 'sliders',
    description: 'Define how purchases move from a request to a compliant commitment.',
    tabs: ['Purchase steps', 'Catalogue & categories'],
  },
  {
    id: 'workflows',
    label: 'Workflows & continuity',
    icon: 'workflow',
    description: 'Bring approval authority, routing and continuity into one place.',
    tabs: [
      'Approval matrix',
      'Approval levels',
      'Evaluation boards',
      'Delegation',
      'Escalation',
      'Emergency & exceptions',
      'Route simulator',
    ],
  },
  {
    id: 'suppliers',
    label: 'Supplier governance',
    icon: 'truck',
    description: 'Set the standards for supplier eligibility, competition and performance.',
    tabs: ['Qualification', 'RFQ rules', 'Evaluation criteria', 'Performance'],
  },
  {
    id: 'services',
    label: 'System services',
    icon: 'server',
    description: 'Manage the services that keep procurement connected and accountable.',
    tabs: [
      'SAGE integration',
      'Notifications',
      'Notification delivery',
      'Document templates',
      'Documents & numbering',
      'Archive & retention',
    ],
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
    id: 'funding',
    name: 'Funding',
    description: 'Budget checks and commitments before a purchase proceeds.',
    groups: [{ tab: 'Budget controls', name: 'Budget controls' }],
  },
  {
    id: 'sourcing',
    name: 'Sourcing',
    description: 'How suppliers are selected, compared and qualified.',
    groups: [
      { tab: 'Sourcing thresholds', name: 'Purchase amounts & methods' },
      { tab: 'RFQ rules', name: 'Quotation rules' },
      { tab: 'Qualification', name: 'Supplier qualification' },
      { tab: 'Evaluation criteria', name: 'Evaluation criteria' },
    ],
  },
  {
    id: 'approval',
    name: 'Approval authority',
    description: 'Approval routes, authority and exceptional purchases.',
    groups: [
      { tab: 'Approval matrix', name: 'Approval routes' },
      { tab: 'Approval levels', name: 'Approval levels' },
      { tab: 'Evaluation boards', name: 'Evaluation boards' },
      { tab: 'Emergency & exceptions', name: 'Emergency & exceptions' },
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
    description: 'Rules for placing orders, receiving goods or services, and reviewing suppliers.',
    groups: [
      { tab: 'Purchase orders & receipts', name: 'Order & receipt rules' },
      { tab: 'Performance', name: 'Supplier performance' },
    ],
  },
] as const;
