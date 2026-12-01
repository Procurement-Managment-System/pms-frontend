/** Realistic Budget Holder overview data for browser tests and screenshots. */
export const overviewTotals = {
  allocated: '516600000.00', pending: '4500000.00', committed: '120000000.00', spent: '80000000.00', available: '316600000.00',
};

export const budgetOverview = {
  ...overviewTotals, financial_year: { id: 2, name: 'FY 2026/27', start_date: '2026-07-01', end_date: '2027-06-30', is_current: true },
  available_years: [{ id: 2, name: 'FY 2026/27' }], currency: 'UGX',
  departments: [
    { allocated: '300000000.00', pending: '4500000.00', committed: '80000000.00', spent: '50000000.00', available: '170000000.00', department: { id: 3, name: 'Sciences' }, has_budget: true },
    { allocated: '116600000.00', pending: '0.00', committed: '25000000.00', spent: '20000000.00', available: '71600000.00', department: { id: 4, name: 'Humanities and Social Studies' }, has_budget: true },
    { allocated: '100000000.00', pending: '0.00', committed: '15000000.00', spent: '10000000.00', available: '75000000.00', department: { id: 5, name: 'Information and Communication Technology' }, has_budget: true },
    { allocated: '0.00', pending: '0.00', committed: '0.00', spent: '0.00', available: '0.00', department: { id: 6, name: 'Sports' }, has_budget: false },
  ],
};

const request = (id: number, title: string, status: string, statusDisplay: string, canReview: boolean, updated: string, requester: string, department: string, total: string) => ({
  id, requester: id + 100, requester_name: requester, title, department: 3, department_name: department,
  status, status_display: statusDisplay, can_review: canReview, estimated_total: total,
  submitted_at: updated, created_at: updated, updated_at: updated, items: [], attachments: [],
  available_actions: canReview ? ['approve', 'return', 'reject'] : [],
});

export const reviewRequests = [
  request(41, 'Microscope servicing', 'SUBMITTED', 'Submitted', true, '2026-11-23T08:30:00Z', 'Amina Nakato', 'Sciences', '2500000.00'),
  request(40, 'Exam printing paper', 'SUBMITTED', 'Submitted', false, '2026-11-22T10:00:00Z', 'Peter Okello', 'Humanities and Social Studies', '1800000.00'),
  request(39, 'Laptop chargers', 'APPROVED', 'Approved', false, '2026-11-21T14:00:00Z', 'Grace Achieng', 'Information and Communication Technology', '950000.00'),
  request(38, 'Lab reagents', 'DELIVERED', 'Delivered', false, '2026-11-20T09:15:00Z', 'Amina Nakato', 'Sciences', '4200000.00'),
  request(37, 'Field trip transport', 'RETURNED_FOR_REVISION', 'Returned for Revision', false, '2026-11-19T11:45:00Z', 'Joseph Mugisha', 'Humanities and Social Studies', '3000000.00'),
  request(36, 'Projector bulbs', 'REJECTED', 'Rejected', false, '2026-11-18T16:20:00Z', 'Grace Achieng', 'Information and Communication Technology', '600000.00'),
];

export const budgetAlerts = [
  { id: 9, event: 'budget_exhaustion', title: 'High budget usage', message: 'Lab reagents · Main campus: 82% used or reserved.', related_type: 'configuration.BudgetItem', related_id: '7', is_read: false, created_at: '2026-11-23T07:00:00Z' },
  { id: 8, event: 'general', title: 'Out of budget', message: 'Printer toner · Main campus: 100% used or reserved.', related_type: 'configuration.BudgetItem', related_id: '8', is_read: true, created_at: '2026-11-20T07:00:00Z' },
];

export const overviewOverrides = {
  '/api/budget-holder/budget-overview/': budgetOverview,
  '/api/requisitions/review/': { count: reviewRequests.length, next: null, previous: null, results: reviewRequests },
  '/api/notifications/': budgetAlerts,
};
