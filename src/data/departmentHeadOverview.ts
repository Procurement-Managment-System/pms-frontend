export type OverviewActivityStatus = 'Pending' | 'Approved' | 'In Review' | 'Rejected';

export interface OverviewActivity {
  date: string;
  reference: string;
  title: string;
  requester: string;
  amount: number;
  status: OverviewActivityStatus;
  requestId: number;
}

export interface OverviewFollowUp {
  reference: string;
  title: string;
  detail: string;
  badge: string;
  tone: 'warning' | 'info' | 'violet';
}

// Temporary presentation data for the Department Head Overview; replace with API data later.
export const departmentHeadOverview = {
  metrics: [
    { label: 'Department Requests', value: '4', note: '2 more than last month', trend: 'up', icon: 'requests', tone: 'blue' },
    { label: 'Pending Decisions', value: '4', note: 'Require your approval', trend: 'attention', icon: 'pending', tone: 'green' },
    { label: 'Completed This Month', value: '18', note: '6 more than last month', trend: 'up', icon: 'complete', tone: 'purple' },
    { label: 'Average Review Time', value: '2.4 days', note: '1.1 days faster than last month', trend: 'down', icon: 'time', tone: 'amber' },
  ] as const,
  budget: {
    total: 245_000_000,
    committed: 176_400_000,
    utilization: 72,
    segments: [
      { name: 'Committed', value: 72, color: '#153a70' },
      { name: 'Spent', value: 18, color: '#2788ee' },
      { name: 'Available', value: 10, color: '#f5a400' },
    ],
  },
  approvals: {
    total: 24,
    segments: [
      { name: 'Approved', value: 50, color: '#15956d' },
      { name: 'Rejected', value: 8, color: '#ef3340' },
      { name: 'In Review', value: 42, color: '#2788ee' },
    ],
  },
  activity: [
    { date: 'Oct 26, 2026', reference: 'REQ-0024', title: 'IT Equipment for Admin Office', requester: 'Jane Doe', amount: 12_500_000, status: 'Pending', requestId: 24 },
    { date: 'Oct 25, 2026', reference: 'REQ-0023', title: 'Classroom Furniture', requester: 'John Kato', amount: 8_200_000, status: 'Approved', requestId: 23 },
    { date: 'Oct 24, 2026', reference: 'REQ-0022', title: 'Stationery Supplies', requester: 'Mary Nambi', amount: 1_750_000, status: 'In Review', requestId: 22 },
    { date: 'Oct 22, 2026', reference: 'REQ-0021', title: 'Laboratory Chemicals', requester: 'Peter Ochieng', amount: 6_400_000, status: 'Approved', requestId: 21 },
    { date: 'Oct 20, 2026', reference: 'REQ-0020', title: 'Sports Equipment', requester: 'Grace Akinyi', amount: 9_800_000, status: 'Rejected', requestId: 20 },
  ] satisfies OverviewActivity[],
  processSummary: [
    '3 requests awaiting your approval',
    '1 request in procurement',
    '1 recent request awaiting funding',
  ],
  workload: [
    { stage: 'Review', count: 4 },
    { stage: 'Validation', count: 3 },
    { stage: 'Sourcing', count: 2 },
    { stage: 'Fulfilment', count: 1 },
  ],
  followUps: [
    { reference: 'REQ-0024', title: 'IT Equipment for Admin Office', detail: 'Pending your approval for 2 days.', badge: 'Action Required', tone: 'warning' },
    { reference: 'REQ-0022', title: 'Stationery Supplies', detail: 'Awaiting budget allocation.', badge: 'Needs Funding', tone: 'info' },
    { reference: 'REQ-0018', title: 'Transport Services', detail: 'Supplier information required.', badge: 'Awaiting Info', tone: 'violet' },
  ] satisfies OverviewFollowUp[],
};

export function formatOverviewUgx(amount: number) {
  return `UGX ${new Intl.NumberFormat('en-UG', { maximumFractionDigits: 0 }).format(amount)}`;
}
