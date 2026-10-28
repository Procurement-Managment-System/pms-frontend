import type { RequestKind } from '../../types';
import { request } from '../client.ts';
import { listRecords } from '../../hooks/useApiCollection.ts';
export type RequisitionType = Exclude<RequestKind, ''>;

export type RequisitionStatus =
  | 'RETURNED'
  | 'DRAFT'
  | 'SUBMITTED'
  | 'RETURNED_FOR_REVISION'
  | 'REJECTED'
  | 'APPROVED'
  | 'RECEIVED'
  | 'DELIVERED'
  | 'VERIFIED'
  | 'DISPUTED';

export interface RequisitionAttachment {
  id: number;
  file: string;
  original_name: string;
  uploaded_by: number | null;
  uploaded_at: string;
}

export interface RequisitionReviewEvent {
  id: number;
  action: 'SUBMITTED' | 'RESUBMITTED' | 'APPROVED' | 'RETURNED' | 'REJECTED';
  previous_status: RequisitionStatus | '';
  status: RequisitionStatus | string;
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
  stages: RequisitionApprovalStage[];
  history: RequisitionApprovalHistoryEntry[];
}

export interface RequisitionApprovalStage {
  id: number;
  name: string;
  order: number;
  role: string;
  state: 'completed' | 'current' | 'rejected' | 'upcoming' | 'not_required' | 'not_reached';
  approver: string | null;
  approver_id: number | null;
  acted_at: string | null;
  comment: string;
}

export interface RequisitionDraftItem {
  id: number;
  catalogue_item: number | null;
  catalogue_item_name: string;
  item_name?: string;
  custom_name?: string;
  custom_details?: string;
  quantity: number;
  unit?: string;
  unit_price?: number | string | null;
  line_total?: number | string | null;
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
  status: RequisitionStatus;
  status_display: string;
  return_reason?: string;
  returned_at?: string | null;
  rejection_reason?: string;
  rejected_at?: string | null;
  can_review?: boolean;
  can_return?: boolean;
  can_edit?: boolean;
  can_approve?: boolean;
  approval_completes_workflow?: boolean;
  estimated_total?: number | string | null;
  department_budget?: {
    financial_year: {
      id: number;
      name: string;
      start_date: string;
      end_date: string;
      is_closed: boolean;
    } | null;
    has_budget: boolean;
    allocated: string;
    pending: string;
    committed: string;
    spent: string;
    available: string;
    request_total: string;
    available_after_request: string;
    exceeds_available: boolean;
  } | null;
  attachments?: RequisitionAttachment[];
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
type RawItem = Partial<Omit<RequisitionDraftItem, 'catalogue_item_name'>> & {
  catalogue_item_name?: string | null;
  estimated_unit_cost?: number | string | null;
  item_name?: string | null;
};
export type RawRequisition = Partial<Omit<RequisitionRecord, 'items'>> & {
  id: number;
  items?: RawItem[];
};

function normalizeItem(raw: RawItem): RequisitionDraftItem {
  const displayName = raw.item_name ?? '';
  return {
    id: raw.id ?? 0,
    catalogue_item: raw.catalogue_item ?? null,
    catalogue_item_name: raw.catalogue_item_name ?? (raw.catalogue_item != null ? displayName : ''),
    item_name: displayName || raw.custom_name || raw.catalogue_item_name || '',
    custom_name: raw.custom_name ?? (raw.catalogue_item == null ? displayName : ''),
    custom_details: raw.custom_details ?? '',
    quantity: raw.quantity ?? 1,
    unit: raw.unit ?? '',
    unit_price: raw.estimated_unit_cost ?? raw.unit_price ?? null,
    line_total: raw.line_total ?? null,
    notes: raw.notes ?? '',
  };
}

export function normalizeRequisition(raw: RawRequisition): RequisitionRecord {
  const status = raw.status === 'RETURNED' ? 'RETURNED_FOR_REVISION' : raw.status ?? 'DRAFT';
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
    return_reason: raw.return_reason ?? raw.rejection_reason,
    returned_at: raw.returned_at ?? raw.rejected_at,
    can_review: raw.can_review ?? status === 'SUBMITTED',
    can_edit: status !== 'REJECTED' && (raw.can_edit ?? ['DRAFT', 'RETURNED_FOR_REVISION'].includes(status)),
    can_approve: raw.can_approve,
    can_return: raw.can_return,
    rejection_reason: raw.rejection_reason,
    rejected_at: raw.rejected_at,
    estimated_total: raw.estimated_total,
    attachments: raw.attachments,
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

function moneyString(value: number | string | null | undefined): string | null {
  if (value == null || value === '') return null;
  const amount = Number(value);
  if (!Number.isFinite(amount)) throw new Error('Enter a valid estimated unit cost.');
  return amount.toFixed(2);
}

function draftPayload(payload: DraftPayload | Partial<DraftPayload>) {
  const { status: _status, items, ...fields } = payload as DraftPayload & { status?: unknown };
  return {
    ...fields,
    ...(items
      ? {
          items: items.map((item) => {
            const catalogueItem = item.catalogue_item ?? null;
            return {
              catalogue_item: catalogueItem,
              custom_name: catalogueItem === null ? (item.custom_name ?? '').trim() : (item.custom_name ?? ''),
              custom_details: item.custom_details ?? '',
              unit: item.unit ?? '',
              quantity: item.quantity,
              estimated_unit_cost: moneyString(item.unit_price),
              notes: item.notes ?? '',
            };
          }),
        }
      : {}),
  };
}

async function loadRequisitions(path: string, signal?: AbortSignal) {
  const records = await listRecords<RawRequisition>(path, signal);
  return records.map(normalizeRequisition);
}

async function loadAttachments(id: number, signal?: AbortSignal): Promise<RequisitionAttachment[]> {
  return listRecords<RequisitionAttachment>(`/api/requisitions/my/${id}/attachments/`, signal);
}

function historyFromStages(stages: RequisitionApprovalStage[]): RequisitionApprovalHistoryEntry[] {
  return stages.map((stage) => ({
    id: stage.id,
    action: stage.state.toUpperCase(),
    stage: stage.name,
    stage_id: stage.id,
    approver: stage.approver,
    approver_id: stage.approver_id,
    details: stage.comment ?? '',
    timestamp: stage.acted_at ?? '',
  }));
}

export const requisitionsApi = {
  async listDrafts(signal?: AbortSignal): Promise<RequisitionDraft[]> {
    const records = await loadRequisitions(
      '/api/requisitions/my/?status=DRAFT&page_size=100',
      signal,
    );
    return records.filter((record) => record.status === 'DRAFT');
  },

  list: (signal?: AbortSignal) =>
    loadRequisitions('/api/requisitions/my/?page_size=100', signal),

  listMine: (signal?: AbortSignal) =>
    loadRequisitions('/api/requisitions/my/?page_size=100', signal),

  listEmergencies: (signal?: AbortSignal) =>
    loadRequisitions(
      '/api/requisitions/my/?page_size=100',
      signal,
    ).then((records) => records.filter((record) => record.is_emergency)),

  listReview: async (search = '', pageSize = 100, signal?: AbortSignal) => {
    const records: RequisitionRecord[] = [];
    const query = new URLSearchParams({ page: '1', page_size: String(pageSize) });
    if (search.trim()) query.set('search', search.trim());
    let path = `/api/requisitions/review/?${query}`;
    while (path) {
      const response = await request<
        RequisitionRecord[] | { count: number; next: string | null; previous: string | null; results: RawRequisition[] }
      >(path, { signal });
      if (Array.isArray(response)) return response.map(normalizeRequisition);
      records.push(...response.results.map(normalizeRequisition));
      if (!response.next) break;
      const nextUrl = new URL(response.next, window.location.origin);
      path = `${nextUrl.pathname}${nextUrl.search}`;
    }
    return records;
  },

  get: async (id: number, signal?: AbortSignal) => {
    const record = normalizeRequisition(await request<RawRequisition>(`/api/requisitions/my/${id}/`, { signal }));
    record.attachments = await loadAttachments(id, signal);
    return record;
  },

  getReview: async (id: number, signal?: AbortSignal) =>
    normalizeRequisition(await request<RawRequisition>(`/api/requisitions/review/${id}/`, { signal })),

  tracking: async (id: number, signal?: AbortSignal) => {
    const tracking = await request<RequisitionTracking>(`/api/requisitions/${id}/tracking/`, { signal });
    const normalizeReview = (review: RequisitionTrackingReview | null) =>
      review ? { ...review, decision: review.decision.toLowerCase() as 'approved' | 'rejected' } : null;
    return {
      ...tracking,
      latest_review: normalizeReview(tracking.latest_review),
      reviews: tracking.reviews?.map((review) => normalizeReview(review)!),
    };
  },

  approvalHistory: async (id: number, signal?: AbortSignal) => {
    const response = await request<
      Omit<RequisitionApprovalHistory, 'history'> & {
        history: RequisitionApprovalHistoryEntry[];
        stages: RequisitionApprovalStage[];
      }
    >(`/api/requisitions/${id}/approval-history/`, { signal });
    return {
      ...response,
      history: response.history.length ? response.history : historyFromStages(response.stages ?? []),
    };
  },

  approve: async (id: number) =>
    normalizeRequisition(await request<RawRequisition>(`/api/requisitions/${id}/approve/`, { method: 'POST' })),

  returnForRevision: async (id: number, reason: string) =>
    normalizeRequisition(
      await request<RawRequisition>(`/api/requisitions/${id}/return/`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      }),
    ),

  reject: async (id: number, reason: string) =>
    normalizeRequisition(
      await request<RawRequisition>(`/api/requisitions/${id}/reject/`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      }),
    ),
  getWorkflowRoute: async (id: number, signal?: AbortSignal) =>
    request<WorkflowRoute>(`/api/workflow-routes/${id}/`, { signal }),

  createDraft: (payload: DraftPayload) =>
    request<RawRequisition>('/api/requisitions/', {
      method: 'POST',
      body: JSON.stringify(draftPayload(payload)),
    }).then(normalizeRequisition),

  submitDraft: (draftId: number) =>
    request<RequisitionDraft>(`/api/requisitions/${draftId}/submit/`, { method: 'POST' }),

  delegateDraft: (draftId: number, delegatedTo: number, note: string) =>
    request<unknown>(`/api/requisitions/${draftId}/delegate/`, {
      method: 'POST',
      body: JSON.stringify({ delegated_to: delegatedTo, note }),
    }),

  updateDraft: (draftId: number, payload: Partial<DraftPayload>) =>
    request<RawRequisition>(`/api/requisitions/${draftId}/`, {
      method: 'PATCH',
      body: JSON.stringify(draftPayload(payload)),
    }).then(normalizeRequisition),

  updateItems: (
    draft: RequisitionDraft,
    items: {
      catalogue_item: number | null;
      custom_name: string;
      quantity: number;
      custom_details?: string;
      unit?: string;
      unit_price?: number | string | null;
      notes: string;
    }[],
  ) =>
    request<RawRequisition>(`/api/requisitions/${draft.id}/`, {
    method: 'PATCH',
    body: JSON.stringify(draftPayload({ items })),
    }).then(normalizeRequisition),

  listAttachments: loadAttachments,

  uploadAttachment: (id: number, file: File) => {
    const body = new FormData();
    body.set('file', file);
    return request<RequisitionAttachment>(`/api/requisitions/my/${id}/attachments/`, {
    method: 'POST',
    body,
    });
  },

  deleteAttachment: (id: number, attachmentId: number) =>
    request<void>(`/api/requisitions/my/${id}/attachments/${attachmentId}/`, { method: 'DELETE' }),

  deleteDraft: (draftId: number) =>
    request<void>(`/api/requisitions/${draftId}/`, { method: 'DELETE' }),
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
