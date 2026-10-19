import { listRecords } from '../hooks/useApiCollection';
import { request } from './client';

export type RequisitionType = 'goods' | 'services';

export interface RequisitionDraftItem {
  id: number;
  catalogue_item: number | null;
  catalogue_item_name: string;
  custom_name: string;
  quantity: number;
  notes: string;
}

export interface RequisitionDraft {
  id: number;
  title: string;
  department: number;
  department_name: string;
  request_type: RequisitionType;
  status: 'DRAFT' | 'SUBMITTED';
  items: RequisitionDraftItem[];
}

export interface RequisitionRecord {
  id: number;
  requester: number;
  title: string;
  department: number;
  department_name: string;
  request_type: RequisitionType;
  request_type_display: string;
  status: 'DRAFT' | 'SUBMITTED' | 'APPROVED' | 'RECEIVED' | 'DELIVERED' | 'VERIFIED' | 'DISPUTED';
  status_display: string;
  is_emergency: boolean;
  emergency_justification: string;
  current_level: number | null;
  current_level_name: string | null;
  workflow_route: number | null;
  workflow_route_name: string | null;
  items: RequisitionDraftItem[];
  submitted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface RequisitionDashboardAnalytics {
  total: number;
  approved: number;
  pending: number;
  rejected: number;
  top_requesters: { name: string; campus: string; requests: number }[];
  most_requested_items: {
    name: string;
    category: string;
    quantity: number;
    requests: number;
  }[];
  categories: { name: string; quantity: number }[];
  monthly_requests: { month: string; requests: number }[];
  monthly_items: { month: string; quantity: number }[];
  departments: { name: string; campus: string; requests: number }[];
  average_times: { stage: string; average_days: number | null }[];
}

export interface WorkflowRoute {
  id: number;
  name: string;
  stages: {
    id: number;
    name: string;
    order: number;
    approval_level_name: string | null;
    is_parallel: boolean;
    is_required: boolean;
  }[];
}

export const requisitionsApi = {
  getDashboardAnalytics: (signal?: AbortSignal) =>
    request<RequisitionDashboardAnalytics>('/api/requisitions/analytics/', { signal }),
  listDrafts: (signal?: AbortSignal) =>
    listRecords<RequisitionDraft>('/api/requisitions/?status=DRAFT&page_size=100', signal),

  list: (signal?: AbortSignal) =>
    listRecords<RequisitionRecord>('/api/requisitions/?page_size=100', signal),

  listEmergencies: (signal?: AbortSignal) =>
    listRecords<RequisitionRecord>('/api/requisitions/?is_emergency=true&page_size=100', signal),

  get: (id: number, signal?: AbortSignal) =>
    request<RequisitionRecord>(`/api/requisitions/${id}/`, { signal }),

  getWorkflowRoute: (id: number, signal?: AbortSignal) =>
    request<WorkflowRoute>(`/api/workflow-routes/${id}/`, { signal }),

  createDraft(
    requestType: RequisitionType,
    departmentId: number,
    items: { catalogue_item: number; quantity: number; notes: string }[],
  ) {
    return request<RequisitionDraft>('/api/requisitions/', {
      method: 'POST',
      body: JSON.stringify({
        title: `${requestType === 'goods' ? 'Goods' : 'Services'} requisition`,
        department: departmentId,
        request_type: requestType,
        items,
      }),
    });
  },

  updateItems(
    draft: RequisitionDraft,
    items: {
      catalogue_item: number | null;
      custom_name: string;
      quantity: number;
      notes: string;
    }[],
  ) {
    return request<RequisitionDraft>(`/api/requisitions/${draft.id}/`, {
      method: 'PATCH',
      body: JSON.stringify({ items }),
    });
  },

  deleteDraft: (draftId: number) =>
    request<void>(`/api/requisitions/${draftId}/`, { method: 'DELETE' }),
};
