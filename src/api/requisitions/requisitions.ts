import { listRecords } from '../../hooks/useApiCollection.ts';
import { request } from '../client.ts';

export type RequisitionType = 'goods' | 'services';
export type RequisitionStatus =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'APPROVED'
  | 'RETURNED'
  | 'REJECTED'
  | 'DELIVERED'
  | 'VERIFIED'
  | 'DISPUTED';

export interface RequisitionReviewEvent {
  id: number;
  action: 'SUBMITTED' | 'RESUBMITTED' | 'APPROVED' | 'RETURNED' | 'REJECTED';
  previous_status: RequisitionStatus | '';
  status: RequisitionStatus;
  status_display: string;
  comment: string;
  actor: number | null;
  actor_name: string | null;
  created_at: string;
}

export interface RequisitionTrackingReview {
  id: number;
  decision: 'approved' | 'rejected';
  decision_display: string;
  comment: string;
  reviewer: number | null;
  reviewer_name: string | null;
  level: number | null;
  level_name: string | null;
  created_at: string;
}

export interface RequisitionTracking {
  id: number;
  status: RequisitionStatus | 'RECEIVED';
  status_display: string;
  current_level: number | null;
  current_level_name: string | null;
  workflow_route: number | null;
  workflow_route_name: string | null;
  submitted_at: string | null;
  updated_at: string;
  needs_changes: boolean;
  latest_review: RequisitionTrackingReview | null;
  reviews: RequisitionTrackingReview[];
}

export interface RequisitionDraftItem {
  id: number;
  catalogue_item: number | null;
  catalogue_item_name: string;
  custom_name: string;
  quantity: number;
  unit?: string;
  unit_price?: number | string | null;
  notes: string;
}

export interface RequisitionRecord {
  id: number;
  requester: number;
  requester_name: string;
  title: string;
  campus?: string;
  cost_centre?: string;
  category?: string;
  justification?: string;
  required_date?: string | null;
  comments?: string;
  department: number | null;
  department_name: string | null;
  request_type: RequisitionType | '';
  request_type_display: string;
  status: RequisitionStatus | 'RECEIVED';
  status_display: string;
  can_review?: boolean;
  can_edit?: boolean;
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

export type RequisitionDraft = RequisitionRecord;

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
  listDrafts: (signal?: AbortSignal) =>
    listRecords<RequisitionDraft>('/api/requisitions/?status=DRAFT&page_size=100', signal),

  list: (signal?: AbortSignal) =>
    listRecords<RequisitionRecord>('/api/requisitions/?page_size=100', signal),

  listEmergencies: (signal?: AbortSignal) =>
    listRecords<RequisitionRecord>('/api/requisitions/?is_emergency=true&page_size=100', signal),

  get: (id: number, signal?: AbortSignal) =>
    request<RequisitionRecord>(`/api/requisitions/${id}/`, { signal }),

  tracking: (id: number, signal?: AbortSignal) =>
    request<RequisitionTracking>(`/api/requisitions/${id}/tracking/`, { signal }),

  history: (id: number, signal?: AbortSignal) =>
    request<RequisitionReviewEvent[]>(`/api/requisitions/${id}/history/`, { signal }),

  review: (id: number, decision: 'APPROVED' | 'RETURNED' | 'REJECTED', comment: string) =>
    request<{ requisition: RequisitionRecord; event: RequisitionReviewEvent }>(
      `/api/requisitions/${id}/review/`,
      {
        method: 'POST',
        body: JSON.stringify({ decision, comment }),
      },
    ),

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
