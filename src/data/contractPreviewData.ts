import type { ContractDetail } from '../api/contracts.ts';

// Temporary visual preview only. Never inserted into PostgreSQL or sent to the API.
const date = (offset: number) => {
  const value = new Date();
  value.setUTCDate(value.getUTCDate() + offset);
  return value.toISOString().slice(0, 10);
};
const examples = [
  [
    'School network maintenance',
    'Kampala Technology Services',
    'ICT',
    18400000,
    'APPROVED',
    'Active',
    210,
  ],
  ['School meals supply', 'Fresh Harvest Foods', 'Catering', 42600000, 'APPROVED', 'Active', 150],
  [
    'Library learning resources',
    'East Africa Educational Supplies',
    'Library',
    12800000,
    'PENDING',
    'Pending approval',
    280,
  ],
  [
    'Campus security services',
    'SafeGuard Services',
    'Administration',
    31200000,
    'APPROVED',
    'Expiring soon',
    18,
  ],
  [
    'Classroom furniture supply',
    'Modern School Furnishings',
    'Administration',
    24700000,
    'PENDING',
    'Pending approval',
    120,
  ],
  [
    'Laboratory equipment servicing',
    'Precision Lab Solutions',
    'Science',
    9600000,
    'APPROVED',
    'Active',
    95,
  ],
  [
    'School transport maintenance',
    'Reliable Fleet Services',
    'Transport',
    16800000,
    'APPROVED',
    'Expiring soon',
    25,
  ],
  [
    'Cleaning and sanitation',
    'BrightSpace Facilities',
    'Administration',
    14500000,
    'APPROVED',
    'Active',
    180,
  ],
  [
    'Internet connectivity renewal',
    'Kampala Technology Services',
    'ICT',
    21000000,
    'RETURNED',
    'Returned',
    240,
  ],
  [
    'Sports equipment supply',
    'Active Sports Uganda',
    'Sports',
    7200000,
    'REJECTED',
    'Rejected',
    110,
  ],
  [
    'Office stationery supply',
    'East Africa Educational Supplies',
    'Administration',
    5400000,
    'CLOSED',
    'Closed',
    -30,
  ],
  [
    'Printer maintenance agreement',
    'PrintCare Solutions',
    'ICT',
    6800000,
    'APPROVED',
    'Expired',
    -8,
  ],
] as const;

export const contractPreviewData: ContractDetail[] = examples.map(
  ([title, supplier, department, value, status, display, end], index) => ({
    id: 900001 + index,
    reference: `CT-PREVIEW-${String(index + 1).padStart(3, '0')}`,
    title,
    supplier: index + 1,
    supplier_name: supplier,
    department: index + 1,
    department_name: department,
    kind: /supply|resources|furniture/.test(title) ? 'GOODS' : 'SERVICES',
    value: String(value),
    currency: 'UGX',
    start_date: date(-120),
    end_date: date(end),
    notice_days: 30,
    status,
    display_status: display,
    description: `Supply and delivery of ${title.toLowerCase()} for the school.`,
    obligations:
      'Meet the agreed delivery schedule, provide supporting documents and resolve reported issues.',
    added_by: 'Sarah Nakato',
    created_at: `${date(-14 - index)}T09:30:00Z`,
    updated_at: `${date(-index)}T10:15:00Z`,
    pending_changes: index === 0 ? 1 : 0,
    pending_evidence: index === 5 ? 1 : 0,
    milestones: [
      {
        id: 1,
        title: 'Mobilisation and initial delivery',
        due_date: date(-60),
        obligation: 'Confirm scope and initial delivery.',
        completed_at: `${date(-60)}T10:00:00Z`,
        completion_notes: 'Initial delivery verified.',
      },
      {
        id: 2,
        title: 'Service review and supplier follow-up',
        due_date: date(7),
        obligation: 'Review service quality and outstanding obligations.',
        completed_at: null,
        completion_notes: '',
      },
    ],
    documents: [
      {
        id: 1,
        title: 'Signed agreement',
        file: 'preview-agreement.pdf',
        uploaded_at: `${date(-14)}T09:30:00Z`,
        added_by: 'Sarah Nakato',
      },
    ],
    evidence: [
      {
        id: 1,
        title: 'Delivery confirmation',
        description: 'Goods and services checked against the agreed scope.',
        delivered_on: date(-3),
        file: 'preview-delivery.pdf',
        status: index === 5 ? 'PENDING' : 'APPROVED',
        reason: index === 5 ? '' : 'Delivery checked and accepted.',
        submitted_by_name: 'Sarah Nakato',
        reviewed_by_name: index === 5 ? '' : 'James Kato',
        reviewed_at: index === 5 ? null : `${date(-2)}T11:00:00Z`,
      },
    ],
    change_requests:
      index === 0
        ? [
            {
              id: 1,
              kind: 'EXTENSION',
              reason: 'Extend the support period to cover the next school term.',
              proposed_end_date: date(300),
              proposed_value: null,
              status: 'PENDING',
              decision_reason: '',
              added_by: 'Sarah Nakato',
              created_at: `${date(-1)}T09:00:00Z`,
            },
          ]
        : [],
    events: [
      {
        id: 1,
        action: 'created',
        reason: 'Contract registered for review.',
        changes: {},
        actor_name: 'Sarah Nakato',
        created_at: `${date(-14)}T09:30:00Z`,
      },
      {
        id: 2,
        action: status === 'PENDING' ? 'submitted' : status.toLowerCase(),
        reason:
          status === 'APPROVED'
            ? 'Terms and supporting documents reviewed.'
            : 'Recorded for the contract review process.',
        changes: {},
        actor_name: 'James Kato',
        created_at: `${date(-7)}T11:15:00Z`,
      },
    ],
  }),
);
