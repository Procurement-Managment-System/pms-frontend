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
  decision_display: string;
  comment: string;
  created_at: string;
}

export interface RequisitionTracking {
  needs_changes: boolean;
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

  history: (id: number, signal?: AbortSignal) =>
    request<RequisitionReviewEvent[]>(`/api/requisitions/${id}/history/`, { signal }),

  // The requisition itself is required; its review history is secondary.
  // If the history call fails (e.g. the endpoint is missing or returns 404),
  // the page still loads with an empty history instead of a full-page error.
  async tracking(id: number, signal?: AbortSignal): Promise<RequisitionTracking> {
    const historyRequest = requisitionsApi.history(id, signal).catch((err) => {
      if (signal?.aborted) throw err;
      console.warn(`Could not load history for requisition ${id}`, err);
      return [] as RequisitionReviewEvent[];
    });

    const [record, events] = await Promise.all([
      requisitionsApi.get(id, signal),
      historyRequest,
    ]);

    const latestEvent = events.at(-1);
    return {
      needs_changes: record.status === 'DRAFT' && latestEvent?.action === 'RETURNED',
      reviews: events.map((event) => ({
        id: event.id,
        decision_display: event.status_display || event.action,
        comment: event.comment,
        created_at: event.created_at,
      })),
    };
  },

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