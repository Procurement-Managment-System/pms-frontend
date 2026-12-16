/**
 * One submitted requisition (REQ-1042) waiting for the Reviewer, with the answers its
 * detail page asks for. Pass `requisitionOverrides` to mockApi.
 */
export const rec = {
  id: 1042, requester: 5, requester_name: 'Sarah Chen', title: 'Cloud Server Licenses', campus: 'Main Campus',
  cost_centre: 'IT-001', justification: 'Requesting licenses for additional servers to support Q2 scaling.',
  required_date: '2026-11-28', comments: 'Requesting licenses for additional servers to support Q2 scaling.',
  department: 3, department_name: 'IT', request_type: 'GOODS', request_type_display: 'Goods', status: 'SUBMITTED',
  status_display: 'Pending Approval', can_review: true, can_return: true, can_approve: true, is_emergency: false,
  emergency_justification: '', current_level: 1, current_level_name: 'Reviewer', workflow_route: 1,
  workflow_route_name: 'Standard', technical_specifications: '', submitted_at: '2026-11-18T10:24:00+03:00',
  created_at: '2026-11-18T10:24:00+03:00', updated_at: '2026-11-18T10:24:00+03:00', estimated_total: 12500000,
  items: [{ id: 1, custom_name: 'Cloud Server License', custom_details: 'Annual license for 10 servers', quantity: 10, unit_price: '1250000', line_total: '12500000', notes: '' }],
  attachments: [
    { id: 1, file: '', original_name: 'quotation.png', uploaded_by: 5, uploaded_at: '2026-11-18T10:20:00+03:00', download_url: '/api/requisitions/1042/attachments/1/file/' },
    { id: 2, file: '', original_name: 'supplier-quote.pdf', uploaded_by: 5, uploaded_at: '2026-11-18T10:21:00+03:00', download_url: '/api/requisitions/1042/attachments/2/file/' },
    { id: 3, file: '', original_name: 'specification.docx', uploaded_by: 5, uploaded_at: '2026-11-18T10:22:00+03:00', download_url: '/api/requisitions/1042/attachments/3/file/' },
  ], reviews: [],
  department_budget: { financial_year: null, has_budget: true, allocated: '80000000', pending: '0', committed: '20000000', spent: '0', available: '60000000', request_total: '12500000', available_after_request: '47500000', exceeds_available: false },
};
export const tracking = { id: 1042, title: rec.title, status: 'SUBMITTED', status_display: 'Pending Approval', is_emergency: false,
  current_level: 1, current_level_name: 'Reviewer', workflow_route: 1, workflow_route_name: 'Standard',
  submitted_at: rec.submitted_at, updated_at: rec.updated_at, needs_changes: false, latest_review: null, reviews: [],
  pending_approvers: [{ id: 1, name: 'Mike Anderson' }] };
export const requisitionOverrides = {
  '/api/requisitions/1042/tracking': tracking,
  '/api/requisitions/1042/messages': [],
  '/api/requisitions/1042/approval-history': { requisition: 1042, title: rec.title, current_stage: 'Budget Holder Approval', pending_approvers: [], stages: [], history: [] },
  '/api/workflow-routes/1': { id: 1, name: 'Standard', code: 'STD', requisition_type: 'GOODS', requisition_type_display: 'Goods', description: '', is_emergency_path: false, is_active: true,
    stages: [
      { id: 1, route: 1, name: 'Budget Holder Approval', order: 1, approval_level: 1, approval_level_name: 'Reviewer', is_parallel: false, is_required: true },
      { id: 2, route: 1, name: 'Finance Approval', order: 2, approval_level: 2, approval_level_name: 'Finance', is_parallel: false, is_required: true },
    ] },
  '/api/requisitions/review/1042': rec,
  '/api/requisitions/1042': rec,
  '/api/requisitions/catalogue-workflow/': [],
  '/api/requisitions/': { count: 1, next: null, previous: null, results: [rec] },
};

