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

export interface OverviewMetric {
  label: string;
  value: string;
  note: string;
  trend: 'up' | 'down' | 'attention';
  icon: 'requests' | 'pending' | 'complete' | 'time';
  tone: 'blue' | 'green' | 'purple' | 'amber';
}

export const departmentHeadOverview = {
  metrics: [
    { label: 'Department Requests', value: '0', note: 'No request data available', trend: 'attention', icon: 'requests', tone: 'blue' },
    { label: 'Pending Decisions', value: '0', note: 'No pending decisions', trend: 'attention', icon: 'pending', tone: 'green' },
    { label: 'Completed This Month', value: '0', note: 'No completed requests', trend: 'attention', icon: 'complete', tone: 'purple' },
    { label: 'Average Review Time', value: '0 days', note: 'No review data available', trend: 'attention', icon: 'time', tone: 'amber' },
  ] as OverviewMetric[],
  budget: {
    total: 0,
    committed: 0,
    utilization: 0,
    segments: [
      { name: 'Committed', value: 0, color: '#153a70' },
      { name: 'Spent', value: 0, color: '#2788ee' },
      { name: 'Available', value: 0, color: '#f5a400' },
    ],
  },
  approvals: {
    total: 0,
    segments: [
      { name: 'Approved', value: 0, color: '#15956d' },
      { name: 'Rejected', value: 0, color: '#ef3340' },
      { name: 'In Review', value: 0, color: '#2788ee' },
    ],
  },
  activity: [] as OverviewActivity[],
  processSummary: [],
  workload: [
    { stage: 'Review', count: 0 },
    { stage: 'Validation', count: 0 },
    { stage: 'Sourcing', count: 0 },
    { stage: 'Fulfilment', count: 0 },
  ],
  followUps: [] as OverviewFollowUp[],
};

export function formatOverviewUgx(amount: number) {
  return `UGX ${new Intl.NumberFormat('en-UG', { maximumFractionDigits: 0 }).format(amount)}`;
}
