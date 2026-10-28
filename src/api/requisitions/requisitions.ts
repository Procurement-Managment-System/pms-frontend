import type { RequestKind } from '../../types';
import { request, requestWithoutAuth } from '../client.ts';
import { listRecords } from '../../hooks/useApiCollection.ts';
import { sampleDepartmentHeadRequests } from '../../utils/departmentHeadRequisition.ts';

// Requisition routes are backed by the API; sample records stay available for explicit previews only.
const USE_SAMPLE_DATA = false;
const sampleFor = (id: number) =>
  USE_SAMPLE_DATA ? sampleDepartmentHeadRequests.find((r) => r.id === id) : undefined;

const sampleTracking = (r: RequisitionRecord): RequisitionTracking => ({
  id: r.id,
  title: r.title,
  status: r.status,
  status_display: r.status_display,
  is_emergency: r.is_emergency,
  current_level: r.current_level,
  current_level_name: r.current_level_name,
  workflow_route: r.workflow_route,
  workflow_route_name: r.workflow_route_name,
  submitted_at: r.submitted_at,
  updated_at: r.updated_at,
  needs_changes: r.status === 'RETURNED_FOR_REVISION',
  latest_review: null,
  reviews: [],
});

const sampleDecision = (r: RequisitionRecord, status: string, reason = ''): RequisitionRecord => ({
  ...r,
  status,
  status_display: status,
  return_reason: reason,
  returned_at: new Date().toISOString(),
});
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
  pending_approvers?: { id: number; name: string }[];
}

export interface RequisitionApprovalHistoryEntry {
  id: number;
  action: string;
  stage: string | null;
  stage_id: number | null;
  approver: string | null;
  approver_id: number | null;
  details: string;
  timestamp: string;
}

export interface RequisitionApprovalHistory {
  requisition: number;
  title: string;
  current_stage: string | null;
  pending_approvers: { id: number; name: string }[];
  history: RequisitionApprovalHistoryEntry[];
}

export interface SpecificationDelegationRecord {
  id: number;
  requisition: number;
  requisition_title: string;
  delegated_by: number;
  delegated_by_name: string;
  delegated_to: number;
  delegated_to_name: string;
  status: 'PENDING' | 'RETURNED';
  note: string;
  created_at: string;
  updated_at: string;
}

export interface RequisitionDraftItem {
  id: number;
  catalogue_item: number | null;
  catalogue_item_name: string;
  custom_name?: string;
  custom_details?: string;
  quantity: number;
  unit?: string;
  unit_price?: number | string | null;
  estimated_unit_cost?: number | string | null;
  notes?: string;
}

// Alias so any file still importing the old name keeps working.
export type RequisitionItemRecord = RequisitionDraftItem;

export interface RequisitionRecord {
  id: number;
  requester: number;
  requester_name?: string;
  title: string;
  campus?: string;
  cost_centre?: string;
  category?: string;
  justification?: string;
  required_date?: string | null;
  comments?: string;
  department?: number | null;
  department_name?: string | null;
  request_type: RequisitionType | '';
  request_type_display: string;
  status: string;
  status_display: string;
  return_reason?: string;
  returned_at?: string | null;
  can_review?: boolean;
  can_return?: boolean;
  can_edit?: boolean;
  is_emergency: boolean;
  is_non_catalogue?: boolean;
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
  custom_details?: string;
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
  is_non_catalogue?: boolean;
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
type RawItem = Partial<RequisitionDraftItem> & {
  estimated_unit_cost?: number | string | null;
};
export type RawRequisition = Partial<Omit<RequisitionRecord, 'items'>> & {
  id: number;
  items?: RawItem[];
};

function normalizeItem(raw: RawItem): RequisitionDraftItem {
  return {
    id: raw.id ?? 0,
    catalogue_item: raw.catalogue_item ?? null,
    catalogue_item_name: raw.catalogue_item_name ?? '',
    custom_name: raw.custom_name ?? '',
    custom_details: raw.custom_details ?? '',
    quantity: raw.quantity ?? 1,
    unit: raw.unit ?? '',
    unit_price: raw.unit_price ?? raw.estimated_unit_cost ?? null,
    notes: raw.notes ?? '',
  };
}

function normalize(raw: RawRequisition): RequisitionRecord {
  const status = raw.status ?? 'DRAFT';
  return {
    ...raw,
    id: raw.id,
    requester: raw.requester ?? 0,
    requester_name: raw.requester_name ?? '',
    title: raw.title ?? '',
    campus: raw.campus ?? '',
    cost_centre: raw.cost_centre ?? '',
    category: raw.category ?? '',
    justification: raw.justification ?? '',
    required_date: raw.required_date ?? null,
    comments: raw.comments ?? '',
    department: raw.department ?? null,
    department_name: raw.department_name ?? null,
    request_type: raw.request_type ?? '',
    request_type_display: raw.request_type_display ?? '',
    status,
    status_display: raw.status_display ?? status,
    can_review: raw.can_review ?? status === 'SUBMITTED',
    can_edit: raw.can_edit ?? ['DRAFT', 'RETURNED_FOR_REVISION'].includes(status),
    is_emergency: raw.is_emergency ?? false,
    emergency_justification: raw.emergency_justification ?? '',
    current_level: raw.current_level ?? null,
    current_level_name: raw.current_level_name ?? null,
    workflow_route: raw.workflow_route ?? null,
    workflow_route_name: raw.workflow_route_name ?? null,
    items: (raw.items ?? []).map(normalizeItem),
    technical_specifications: raw.technical_specifications ?? '',
    submitted_at: raw.submitted_at ?? null,
    created_at: raw.created_at ?? '',
    updated_at: raw.updated_at ?? '',
  };
}

export const requisitionsApi = {
  // The backend's /my/ endpoint already returns only the current user's
  // requests, so no session check or requester filter is needed here.
  async listDrafts(signal?: AbortSignal, withoutAuth = false): Promise<RequisitionDraft[]> {
    const records = await listRecords<RequisitionRecord>(
      '/api/requisitions/my/?status=DRAFT&page_size=100',
      signal,
      withoutAuth,
    );
    return records.filter((record) => record.status === 'DRAFT');
  },

  list: (signal?: AbortSignal, withoutAuth = false) =>
    listRecords<RequisitionRecord>('/api/requisitions/?page_size=100', signal, withoutAuth),

  listMine: (signal?: AbortSignal, withoutAuth = false) =>
    listRecords<RequisitionRecord>('/api/requisitions/my/?page_size=100', signal, withoutAuth),

  async listForReview(signal?: AbortSignal, withoutAuth = false): Promise<RequisitionRecord[]> {
    const records = await listRecords<RawRequisition>(
      '/api/requisitions/review/?page_size=100',
      signal,
      withoutAuth,
    );
    return records.map((record) => ({ ...normalize(record), can_review: true }));
  },

  listEmergencies: (signal?: AbortSignal, withoutAuth = false) =>
    listRecords<RequisitionRecord>(
      '/api/requisitions/?is_emergency=true&page_size=100',
      signal,
      withoutAuth,
    ),

  listSpecificationDelegations: (signal?: AbortSignal, withoutAuth = false) =>
    listRecords<SpecificationDelegationRecord>(
      '/api/requisitions/specification-delegations/?status=PENDING&page_size=100',
      signal,
      withoutAuth,
    ),

  submitTechnicalSpecifications: (requisitionId: number, technicalSpecifications: string, withoutAuth = false) =>
    (withoutAuth ? requestWithoutAuth : request)<RawRequisition>(`/api/requisitions/${requisitionId}/specifications/`, {
      method: 'POST',
      body: JSON.stringify({ technical_specifications: technicalSpecifications }),
    }),

 get: async (id: number, signal?: AbortSignal, withoutAuth = false) => {
  const sample = sampleFor(id);
  if (sample) return normalize(sample as RawRequisition);
  return normalize(await (withoutAuth ? requestWithoutAuth : request)<RawRequisition>(`/api/requisitions/${id}/`, { signal }));
},

tracking: async (id: number, signal?: AbortSignal, withoutAuth = false) => {
  const sample = sampleFor(id);
  if (sample) return sampleTracking(sample);
  return (withoutAuth ? requestWithoutAuth : request)<RequisitionTracking>(`/api/requisitions/${id}/tracking/`, { signal });
},

approvalHistory: async (id: number, signal?: AbortSignal, withoutAuth = false) =>
  (withoutAuth ? requestWithoutAuth : request)<RequisitionApprovalHistory>(`/api/requisitions/${id}/approval-history/`, { signal }),

approve: async (id: number, withoutAuth = false) => {
  const sample = sampleFor(id);
  if (sample) return sampleDecision(sample, 'APPROVED');
  return normalize(await (withoutAuth ? requestWithoutAuth : request)<RawRequisition>(`/api/requisitions/${id}/approve/`, { method: 'POST' }));
},

returnForRevision: async (id: number, reason: string, withoutAuth = false) => {
  const sample = sampleFor(id);
  if (sample) return sampleDecision(sample, 'RETURNED_FOR_REVISION', reason);
  return normalize(
    await (withoutAuth ? requestWithoutAuth : request)<RawRequisition>(`/api/requisitions/${id}/return/`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),
  );
},

reject: async (id: number, reason: string, withoutAuth = false) => {
  const sample = sampleFor(id);
  if (sample) return sampleDecision(sample, 'DRAFT', reason);
  return normalize(
    await (withoutAuth ? requestWithoutAuth : request)<RawRequisition>(`/api/requisitions/${id}/reject/`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),
  );
},
  getWorkflowRoute: async (id: number, signal?: AbortSignal, withoutAuth = false) =>
    (withoutAuth ? requestWithoutAuth : request)<WorkflowRoute>(`/api/workflow-routes/${id}/`, { signal }),

  createDraft: (payload: DraftPayload, withoutAuth = false) =>
    (withoutAuth ? requestWithoutAuth : request)<RequisitionDraft>('/api/requisitions/', {
      method: 'POST',
      body: JSON.stringify({ ...payload, status: 'DRAFT' }),
    }),

  submitDraft: (draftId: number, withoutAuth = false) =>
    (withoutAuth ? requestWithoutAuth : request)<RequisitionDraft>(`/api/requisitions/${draftId}/submit/`, { method: 'POST' }),

  delegateDraft: (draftId: number, delegatedTo: number, note: string, withoutAuth = false) =>
    (withoutAuth ? requestWithoutAuth : request)<unknown>(`/api/requisitions/${draftId}/delegate/`, {
      method: 'POST',
      body: JSON.stringify({ delegated_to: delegatedTo, note }),
    }),

  updateDraft: (draftId: number, payload: Partial<DraftPayload>, withoutAuth = false) =>
    (withoutAuth ? requestWithoutAuth : request)<RequisitionDraft>(`/api/requisitions/${draftId}/`, {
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
    withoutAuth = false,
  ) =>
    (withoutAuth ? requestWithoutAuth : request)<RequisitionDraft>(`/api/requisitions/${draft.id}/`, {
      method: 'PATCH',
      body: JSON.stringify({ items }),
    }),

  deleteDraft: (draftId: number, withoutAuth = false) =>
    (withoutAuth ? requestWithoutAuth : request)<void>(`/api/requisitions/${draftId}/`, { method: 'DELETE' }),
};

/** Resolve legacy rejected/returned records that the API still stores as drafts. */
export async function resolveRequesterVisibleStatuses(
  records: RequisitionRecord[],
  signal?: AbortSignal,
): Promise<RequisitionRecord[]> {
  const candidates = records.filter((record) =>
    record.status === 'DRAFT' && Boolean(record.return_reason?.trim() || record.returned_at),
  );
  const results = await Promise.allSettled(
    candidates.map((record) => requisitionsApi.tracking(record.id, signal)),
  );
  const statusById = new Map<number, 'REJECTED' | 'RETURNED_FOR_REVISION'>();
  results.forEach((result, index) => {
    const record = candidates[index];
    if (result.status !== 'fulfilled' || !record) return;
    const tracking = result.value;
    const review = tracking.latest_review ?? tracking.reviews?.at(-1);
    if (review?.decision === 'rejected') statusById.set(record.id, 'REJECTED');
    else if (tracking.needs_changes) statusById.set(record.id, 'RETURNED_FOR_REVISION');
  });
  return records.map((record) => {
    const status = statusById.get(record.id);
    if (!status) return record;
    return { ...record, status, status_display: status === 'REJECTED' ? 'Rejected' : 'Returned for revision' };
  });
}
