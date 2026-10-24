import type { RequestKind } from '../../types';
import { request } from '../client.ts';
import { listRecords } from '../../hooks/useApiCollection.ts';

export type RequisitionType = Exclude<RequestKind, ''>;

export type RequisitionStatus = string;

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
  title: string;
  status: string;
  status_display: string;
  is_emergency: boolean;
  current_level: number | null;
  current_level_name: string | null;
  workflow_route: number | null;
  workflow_route_name: string | null;
  submitted_at: string | null;
  updated_at: string;
  needs_changes: boolean;
  latest_review: RequisitionTrackingReview | null;
  reviews?: RequisitionTrackingReview[];
}

export interface RequisitionDraftItem {
  id: number;
  catalogue_item: number | null;
  catalogue_item_name: string;
  custom_name: string;
  quantity: number;
  unit: string;
  unit_price: number | string | null;
  notes: string;
}

// Alias so any file still importing the old name keeps working.
export type RequisitionItemRecord = RequisitionDraftItem;

export interface RequisitionRecord {
  id: number;
  requester: number;
  requester_name: string;
  title: string;
  campus: string;
  cost_centre: string;
  category: string;
  justification: string;
  required_date: string | null;
  comments: string;
  department: number | null;
  department_name: string | null;
  request_type: RequisitionType | '';
  request_type_display: string;
  status: string;
  status_display: string;
  return_reason?: string;
  returned_at?: string | null;
  can_review: boolean;
  can_edit: boolean;
  is_emergency: boolean;
  emergency_justification: string;
  current_level: number | null;
  current_level_name: string | null;
  workflow_route: number | null;
  workflow_route_name: string | null;
  items: RequisitionItemRecord[];
  technical_specifications: string;
  submitted_at: string | null;
  created_at: string;
  updated_at: string;
}

export type RequisitionDraft = RequisitionRecord;

export interface DraftItemInput {
  catalogue_item?: number | null;
  custom_name?: string;
  quantity: number;
  unit?: string;
  unit_price?: number | string | null;
  notes?: string;
}

export interface DraftPayload {
  title?: string;
  campus?: string;
  cost_centre?: string;
  category?: string;
  justification?: string;
  required_date?: string | null;
  comments?: string;
  department?: number | null;
  request_type: RequisitionType;
  is_emergency?: boolean;
  emergency_justification?: string;
  items?: DraftItemInput[];
}

export interface WorkflowRouteStage {
  id: number;
  route: number;
  name: string;
  order: number;
  approval_level: number | null;
  approval_level_name: string | null;
  is_parallel: boolean;
  is_required: boolean;
}

export interface WorkflowRoute {
  id: number;
  name: string;
  code: string;
  requisition_type: RequisitionType;
  requisition_type_display: string;
  description: string;
  is_emergency_path: boolean;
  is_active: boolean;
  stages: WorkflowRouteStage[];
}

export const requisitionsApi = {
  // The backend's /my/ endpoint already returns only the current user's
  // requests, so no session check or requester filter is needed here.
  async listDrafts(signal?: AbortSignal): Promise<RequisitionDraft[]> {
    const records = await listRecords<RequisitionRecord>(
      '/api/requisitions/my/?status=DRAFT&page_size=100',
      signal,
    );
    return records.filter((record) => record.status === 'DRAFT');
  },

  list: (signal?: AbortSignal) =>
    listRecords<RequisitionRecord>('/api/requisitions/?page_size=100', signal),

  listEmergencies: (signal?: AbortSignal) =>
    listRecords<RequisitionRecord>(
      '/api/requisitions/?is_emergency=true&page_size=100',
      signal,
    ),

  get: (id: number, signal?: AbortSignal) =>
    request<RequisitionRecord>(`/api/requisitions/${id}/`, { signal }),

  tracking: (id: number, signal?: AbortSignal) =>
    request<RequisitionTracking>(`/api/requisitions/${id}/tracking/`, { signal }),

  approve: (id: number) =>
    request<RequisitionRecord>(`/api/requisitions/${id}/approve/`, { method: 'POST' }),

  reject: (id: number, reason: string) =>
    request<RequisitionRecord>(`/api/requisitions/${id}/reject/`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),

  returnForRevision: (id: number, reason: string) =>
    request<RequisitionRecord>(`/api/requisitions/${id}/return/`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),

  getWorkflowRoute: (id: number, signal?: AbortSignal) =>
    request<WorkflowRoute>(`/api/workflow-routes/${id}/`, { signal }),

  createDraft: (
    requestType: RequisitionType,
    departmentId: number,
    items: DraftItemInput[],
  ) =>
    request<RequisitionDraft>('/api/requisitions/', {
      method: 'POST',
      body: JSON.stringify({
        request_type: requestType,
        department: departmentId,
        items,
        status: 'DRAFT',
      }),
    }),

  updateDraft: (draftId: number, payload: Partial<DraftPayload>) =>
    request<RequisitionDraft>(`/api/requisitions/${draftId}/`, {
      method: 'PATCH',
      body: JSON.stringify({ ...payload, status: 'DRAFT' }),
    }),

  updateItems: (
    draft: RequisitionDraft,
    items: {
      catalogue_item: number | null;
      custom_name: string;
      quantity: number;
      notes: string;
    }[],
  ) =>
    request<RequisitionDraft>(`/api/requisitions/${draft.id}/`, {
      method: 'PATCH',
      body: JSON.stringify({ items }),
    }),

  deleteDraft: (draftId: number) =>
    request<void>(`/api/requisitions/${draftId}/`, { method: 'DELETE' }),
};
