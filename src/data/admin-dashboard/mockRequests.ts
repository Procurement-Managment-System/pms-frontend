import type { Draft, ProcurementRequest } from '../../types/requests.ts';

// Dummy data until backend integration. Replace with existing API service calls.
export const mockDrafts: Draft[] = [
  { id: 'DRF-001', title: 'Classroom teaching materials', lastUpdated: '2026-10-12', itemCount: 12 },
  { id: 'DRF-002', title: 'Printer maintenance service', lastUpdated: '2026-10-09', itemCount: 2 },
  { id: 'DRF-003', title: 'Sports equipment', lastUpdated: '2026-10-05', itemCount: 8 },
];

export const mockStats = { total: 18, approved: 18, pending: 18, rejected: 18 };

const stages = (): ProcurementRequest['stages'] => [
  { name: 'Requisition Submission', status: 'completed', role: 'Requester', date: '02 Oct 2026' },
  { name: 'Department Review', status: 'completed', role: 'Head of Department', date: '03 Oct 2026' },
  { name: 'Budget / Finance Review', status: 'rejected', role: 'Finance Officer', date: '05 Oct 2026' },
  ...['Procurement Sourcing', 'RFQ Decision', 'Order / Contract Issued', 'Goods / Service Fulfilled', 'Delivery / Service Accepted']
    .map((name) => ({ name, status: 'not_reached' as const })),
];

export const mockRequests: ProcurementRequest[] = [
  {
    id: 'req-001',
    reference: 'REQ-0001',
    title: 'Office furniture',
    submittedBy: 'Grace Namukasa',
    campus: 'Primary Campus',
    department: 'Administration',
    submittedAt: '2026-10-02T09:30:00',
    status: 'Rejected',
    category: 'Goods',
    totalAmountUGX: 4_500_000,
    stages: stages(),
    rejection: {
      by: 'Peter Okello', role: 'Finance Officer', at: '2026-10-05T14:15:00',
      reason: 'Furniture purchases are not approved for the current term. Existing furniture is still available for use.',
    },
    summary: {
      purpose: 'Replace worn furniture in the administration offices.',
      description: 'Desks and chairs for the front office and bursar’s office.',
      items: [{ name: 'Office desk', quantity: 3 }, { name: 'Office chair', quantity: 6 }],
      notes: 'Preferred delivery before the start of next term.',
    },
    documents: [{ id: 'd1', fileName: 'furniture-quotation.pdf' }, { id: 'd2', fileName: 'needs-assessment.docx' }],
    comments: [{ id: 'c1', author: 'Grace Namukasa', text: 'Attached the supplier quotation.', createdAt: '2026-10-02T09:45:00' }],
  },
];

export const getRequestById = (id: string) => mockRequests.find((r) => r.id === id);
