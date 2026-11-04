import type { ProcurementRuleRecord } from '../api/configuration/procurementRules.ts';
import type { RequisitionRecord } from '../api/requisitions/requisitions.ts';

const common = {
  requester: 1,
  request_type: 'goods' as const,
  request_type_display: 'Goods',
  is_emergency: false,
  emergency_justification: '',
  current_level: null,
  current_level_name: null,
  workflow_route: null,
  workflow_route_name: 'Standard procurement approval',
  technical_specifications: 'Standard specification review completed.',
  submitted_at: '2026-10-06T08:30:00Z',
  created_at: '2026-10-05T08:30:00Z',
  updated_at: '2026-10-06T08:30:00Z',
  campus: 'Main Campus',
  cost_centre: 'ICT-240',
  requester_name: 'Sarah Nakitto',
};

function sample(id: number, title: string, department: string, status: RequisitionRecord['status'], estimated_total: number, itemName: string, quantity: number, submitted_at: string): RequisitionRecord {
  return {
    ...common,
    id,
    title,
    department: id % 4 + 1,
    department_name: department,
    status,
    status_display: status === 'APPROVED' ? 'Approved' : status.replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase()),
    estimated_total,
    submitted_at,
    items: [{
      id: id * 10,
      catalogue_item: null,
      catalogue_item_name: itemName,
      item_name: itemName,
      custom_name: itemName,
      custom_details: 'Standard institutional specification',
      quantity,
      unit: 'Unit',
      unit_price: estimated_total / quantity,
      line_total: estimated_total,
      notes: '',
    }],
  };
}

export const procurementDemoRequisitions: RequisitionRecord[] = [
  sample(2401, 'Purchase of ICT laptops', 'ICT', 'APPROVED', 12500000, 'Business laptops', 10, '2026-10-06T08:30:00Z'),
  sample(2402, 'Laboratory chemicals', 'Sciences', 'APPROVED', 6800000, 'Laboratory reagent set', 8, '2026-10-09T10:15:00Z'),
  sample(2403, 'Office furniture', 'Administration', 'APPROVED', 4200000, 'Ergonomic office chairs', 12, '2026-10-14T12:00:00Z'),
  sample(2404, 'Sports equipment', 'Co-curricular', 'RECEIVED', 2750000, 'Sports equipment pack', 5, '2026-10-18T09:45:00Z'),
  sample(2405, 'Network switches', 'ICT', 'DELIVERED', 3950000, 'Managed network switch', 3, '2026-10-22T14:20:00Z'),
  sample(2406, 'Library reference books', 'Library', 'RETURNED_FOR_REVISION', 1850000, 'Reference book collection', 25, '2026-10-25T11:10:00Z'),
  sample(2407, 'Cleaning supplies', 'Estates', 'VERIFIED', 980000, 'Cleaning supplies bundle', 20, '2026-10-28T08:05:00Z'),
  sample(2408, 'Projector replacement', 'Teaching & Learning', 'APPROVED', 5400000, 'Laser projector', 2, '2026-11-02T07:50:00Z'),
];

export const procurementDemoRules: ProcurementRuleRecord[] = [
  { id: 1, code: 'RFQ-LOW', name: 'Request for Quotations', procurement_method: 'rfq', procurement_method_display: 'Request for Quotations', description: 'Invite qualified suppliers to submit written quotations.', min_amount: 0, max_amount: 10000000, requires_rfq: true, minimum_quotes: 3, requires_board_approval: false, currency: 'UGX', is_active: true, created_at: '', updated_at: '' },
  { id: 2, code: 'OPEN-TENDER', name: 'Open Competitive Bidding', procurement_method: 'open_tender', procurement_method_display: 'Open Competitive Bidding', description: 'Advertise the opportunity and evaluate all responsive bids.', min_amount: 10000001, max_amount: null, requires_rfq: false, minimum_quotes: 0, requires_board_approval: true, currency: 'UGX', is_active: true, created_at: '', updated_at: '' },
  { id: 3, code: 'RESTRICTED', name: 'Restricted Tender', procurement_method: 'restricted_tender', procurement_method_display: 'Restricted Tender', description: 'Invite a shortlist of qualified suppliers to compete.', min_amount: 5000000, max_amount: 25000000, requires_rfq: false, minimum_quotes: 3, requires_board_approval: false, currency: 'UGX', is_active: true, created_at: '', updated_at: '' },
];
