import type { RequestKind } from '../../types';
import { request } from '../client.ts';
import { listRecords } from '../../hooks/useApiCollection.ts';

export type RequisitionType = Exclude<RequestKind, ''>;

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
  can_review: boolean;
  can_edit: boolean;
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

export type RequisitionReviewEvent = {
  id: number;
  action: 'SUBMITTED' | 'RESUBMITTED' | 'APPROVED' | 'RETURNED';
  actor_name: string | null;
  created_at: string;
  comment: string;
};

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

interface AuditLogRecord {
  id: number;
  actor_name: string | null;
  details: string;
  created_at: string;
}

function toReviewEvent(
  log: AuditLogRecord,
  hasPriorSubmission: boolean,
): RequisitionReviewEvent | null {
  const details = log.details.toLowerCase();
  let action: RequisitionReviewEvent['action'];

  if (details.includes('submitted')) {
    action = hasPriorSubmission ? 'RESUBMITTED' : 'SUBMITTED';
  } else if (details.includes('approved')) {
    action = 'APPROVED';
  } else if (details.includes('rejected') || details.includes('returned')) {
    action = 'RETURNED';
  } else {
    return null;
  }

  const reason = log.details.match(/reason:\s*([\s\S]*)$/i)?.[1]?.trim() ?? '';
  return {
    id: log.id,
    action,
    actor_name: log.actor_name,
    created_at: log.created_at,
    comment: reason,
  };
}

export const requisitionsApi = {
  async listDrafts(signal?: AbortSignal): Promise<RequisitionDraft[]> {
    const session = await request<{
      authenticated: boolean;
      user: { id: string } | null;
    }>('/auth/session/', { signal });
    if (!session.authenticated || !session.user) return [];

    const records = await listRecords<RequisitionRecord>(
      '/api/requisitions/?status=DRAFT&page_size=100',
      signal,
    );
    return records.filter(
      (record) => record.status === 'DRAFT' && String(record.requester) === session.user?.id,
    );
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

  async history(id: number, signal?: AbortSignal): Promise<RequisitionReviewEvent[]> {
    const query = new URLSearchParams({
      module: 'requisitions',
      object_id: String(id),
      page_size: '100',
    });
    const records = await listRecords<AuditLogRecord>(`/api/audit-logs/?${query}`, signal);
    let hasPriorSubmission = false;
    return records
      .sort((left, right) => left.created_at.localeCompare(right.created_at))
      .flatMap((record) => {
        const event = toReviewEvent(record, hasPriorSubmission);
        if (event?.action === 'SUBMITTED' || event?.action === 'RESUBMITTED')
          hasPriorSubmission = true;
        return event ? [event] : [];
      });
  },

  review: (id: number, decision: 'APPROVED' | 'RETURNED', comment: string) =>
    request<RequisitionRecord>(
      `/api/requisitions/${id}/${decision === 'APPROVED' ? 'approve' : 'reject'}/`,
      {
        method: 'POST',
        ...(decision === 'RETURNED' && {
          body: JSON.stringify({ reason: comment }),
        }),
      },
    ),

  getWorkflowRoute: (id: number, signal?: AbortSignal) =>
    request<WorkflowRoute>(`/api/workflow-routes/${id}/`, { signal }),

  deleteDraft: (draftId: number) =>
    request<void>(`/api/requisitions/${draftId}/`, { method: 'DELETE' }),
};
