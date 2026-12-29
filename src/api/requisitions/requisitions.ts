import type { LineKind, RequestKind } from '../../types';
import { request, requestWithoutAuth } from '../client.ts';
import { listRecords } from '../../hooks/useApiCollection.ts';
import { requisitionStatus } from '../../lib/status/index.ts';
import { requestKindLabel } from '../../types/requisition.ts';
import type { RequisitionContractSummary, RequisitionPurchaseOrderSummary } from './fulfilment.ts';
import type { CatalogueWorkflowSummary } from './catalogueWorkflow.ts';
export type RequisitionType = Exclude<RequestKind, ''>;

export type RequisitionStatus =
  | 'RETURNED'
  | 'DRAFT'
  | 'SUBMITTED'
  | 'RETURNED_FOR_REVISION'
  | 'REJECTED'
  | 'APPROVED'
  | 'COMPLETED'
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
  /** API path that returns the file to people who can see the request (once the backend adds it). */
  download_url?: string;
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
  fulfilment?: { sourcing_started: boolean; order_issued_at: string | null; delivered_at: string | null; verified_at: string | null };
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
  returned_level?: number | null;
  latest_review: RequisitionTrackingReview | null;
  reviews?: RequisitionTrackingReview[];
  pending_approvers?: { id: number; name: string }[];
  approval_stages?: RequisitionApprovalStage[];
}

export interface RequisitionMessage {
  id: number;
  author: number | null;
  author_name: string;
  body: string;
  created_at: string;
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
  is_parallel?: boolean;
  role: string;
  state: 'completed' | 'current' | 'rejected' | 'upcoming' | 'not_required' | 'not_reached' | 'returned';
  approver: string | null;
  approver_id: number | null;
  acted_at: string | null;
  comment: string;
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

export interface FinanceBudgetValidationRecord {
  id: number;
  requisition: number;
  financial_year: number | null;
  financial_year_name: string | null;
  requested_amount: string;
  available_amount: string | null;
  is_sufficient: boolean;
  message: string;
  validated_by: number | null;
  validator_name: string | null;
  validated_at: string;
}

export interface RequisitionDraftItem {
  purpose?: string;
  requested_classification?: 'academic' | 'non_academic' | 'shop_services' | '';
  id: number;
  catalogue_item: number | null;
  catalogue_item_name: string;
  catalogue_item_code?: string;
  item_name?: string;
  custom_name?: string;
  custom_details?: string;
  quantity: number;
  unit?: string;
  unit_price?: number | string | null;
  line_total?: number | string | null;
  budget_details?: { cost_centre: string; start_date: string; end_date: string; allocated: number | string; spent: number | string; reserved: number | string; available: number | string; projected_remaining: number | string; issue?: string } | null;
  estimated_unit_cost?: number | string | null;
  notes?: string;
  /** Per-line type, sent back on Goods & services (`mixed`) requests. */
  item_type?: LineKind | null;
}

// Alias so any file still importing the old name keeps working.
export type RequisitionItemRecord = RequisitionDraftItem;

export interface WorkActivityEvent {
  id: string;
  actor_id: number | null;
  actor_name: string;
  action: string;
  subject: string;
  timestamp: string;
}

export interface RequestHolder {
  stage: string;
  role: string;
  people: { id: number; name: string; role: string }[];
  more_people: boolean;
  /** One person has claimed the work. */
  claimed: boolean;
  /** For example "Finance – Martha". */
  label: string;
  next_action: string;
}

export interface RequisitionRecord {
  /** Reviewers check specifications only: the server sends them no prices (UAT 22 Dec). */
  prices_hidden?: boolean;
  /** Who holds the request now and the next action; null when finished (or in lists). */
  current_holder?: RequestHolder | null;
  work_activity?: WorkActivityEvent[];
  /** The category the requester chose to browse by, saved with the draft. */
  selected_category?: string;
  catalogue_workflow?: CatalogueWorkflowSummary | null;
  routing_mode?: 'legacy' | 'catalogue';
  /** Set on a follow-on request created when part of a catalogue request is approved. */
  catalogue_parent?: number | null;
  is_archived?: boolean;
  id: number;
  requester: number;
  requester_name?: string;
  title: string;
  campus?: string;
  cost_centre?: string;
  budget_line_name?: string;
  category?: string;
  justification?: string;
  required_date?: string | null;
  comments?: string;
  department?: number | null;
  department_name?: string | null;
  school?: number | null;
  shop?: number | null;
  shop_name?: string | null;
  classification?: 'academic' | 'non_academic' | '';
  section?: number | null;
  section_name?: string | null;
  physical_campus_name?: string | null;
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
  can_validate_budget?: boolean;
  finance_outcome?: 'In Review' | 'Approved' | 'Returned' | 'Rejected';
  reviews?: RequisitionTrackingReview[];
  approval_completes_workflow?: boolean;
  estimated_total?: number | string | null;
  available_actions?: string[];
  /** Plain-English reason the viewer cannot approve now; null when "approve" is in available_actions. */
  approval_blocked_reason?: string | null;
  approval_stages?: RequisitionApprovalStage[];
  can_reject?: boolean;
  finance_budget_validation?: {
    id: number;
    financial_year_name: string | null;
    requested_amount: string;
    available_amount: string | null;
    is_sufficient: boolean;
    message: string;
    validator_name: string | null;
    validated_at: string;
  } | null;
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
    request_total: string | null;
    available_after_request: string | null;
    exceeds_available: boolean;
    requires_exception?: boolean;
    item_budget_issue?: string;
  } | null;
  attachments?: RequisitionAttachment[];
  is_emergency: boolean;
  is_non_catalogue?: boolean;
  emergency_justification: string;
  current_level: number | null;
  current_level_name: string | null;
  workflow_route: number | null;
  workflow_route_name: string | null;
  workflow_route_is_exception?: boolean;
  exception_authorized_by?: number | null;
  exception_authorized_at?: string | null;
  exception_reason?: string;
  budget_exception_requested_at?: string | null;
  budget_exception_reason?: string;
  exception_authorized_amount?: number | string | null;
  exception_authorization_valid?: boolean;
  procurement_rule?: number | null;
  procurement_rule_name?: string | null;
  procurement_method?: string;
  procurement_method_display?: string;
  sourcing_status?: 'NOT_ASSIGNED' | 'DRAFT' | 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED' | string;
  purchase_order_award?: {
    next_document?: 'PURCHASE_ORDER' | '';
    award_id: number;
    award_reference: string;
    approved_by: number | null;
    approved_by_name: string;
    approved_at: string | null;
    solicitation_id: number;
    winning_quote_id: number;
    supplier_name: string;
    requisition_quote_amount?: string;
    supplier_id?: number;
    line_prices?: Record<number, string>;
  } | null;
  proposed_supplier?: string;
  estimated_procurement_amount?: number | string | null;
  single_source_reason_category?: string;
  single_source_justification?: string;
  single_source_evidence_name?: string;
  single_source_evidence_url?: string | null;
  single_source_purchase?: { id: number; supplier: number; supplier_name: string; justification: string } | null;
  /** Set while the requisition's services are ready for a contract; null once one exists. */
  contract_award?: { supplier_name?: string; next_document?: 'CONTRACT' | ''; award_id?: number; winning_quote_id?: number; supplier_id: number } | null;
  /** The service contract prepared from this requisition, once there is one. */
  contract?: RequisitionContractSummary | null;
  /** The purchase order prepared from this requisition's goods, once there is one. */
  purchase_order?: RequisitionPurchaseOrderSummary | null;
  items: RequisitionItemRecord[];
  technical_specifications: string;
  submitted_at: string | null;
  created_at: string;
  updated_at: string;
}

export type RequisitionDraft = RequisitionRecord;

export interface DraftItemInput {
  item_type?: LineKind;
  catalogue_item?: number | null;
  custom_name?: string;
  custom_details?: string;
  quantity: number;
  unit?: string;
  unit_price?: number | string | null;
  /** For items not in the catalogue: how the item is used. */
  requested_classification?: 'academic' | 'non_academic' | 'shop_services';
  notes?: string;
}

export interface DraftPayload {
  title?: string;
  routing_mode?: 'legacy' | 'catalogue';
  school?: number | null;
  shop?: number | null;
  section?: number | null;
  campus?: string;
  cost_centre?: string;
  budget_line_name?: string;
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
/** An item's display name with its catalogue code, e.g. "Abacus (ITM-1191)". */
export function requisitionItemLabel(
  item: { item_name?: string | null; custom_name?: string | null; catalogue_item_name?: string | null; catalogue_item_code?: string | null },
  fallback = 'Unspecified item',
): string {
  const name = item.custom_name || item.catalogue_item_name || item.item_name || fallback;
  return item.catalogue_item_code ? `${name} (${item.catalogue_item_code})` : name;
}

type RawItem = Partial<Omit<RequisitionDraftItem, 'catalogue_item_name' | 'catalogue_item_code'>> & {
  catalogue_item_name?: string | null;
  catalogue_item_code?: string | null;
  estimated_unit_cost?: number | string | null;
  item_name?: string | null;
};
export type RawRequisition = Partial<Omit<RequisitionRecord, 'items'>> & {
  id: number;
  items?: RawItem[];
};

function normalizeItem(raw: RawItem): RequisitionItemRecord {
  const displayName = raw.item_name ?? '';
  return {
    id: raw.id ?? 0,
    catalogue_item: raw.catalogue_item ?? null,
    catalogue_item_name: raw.catalogue_item_name ?? (raw.catalogue_item != null ? displayName : ''),
    catalogue_item_code: raw.catalogue_item_code ?? '',
    item_name: displayName || raw.custom_name || raw.catalogue_item_name || '',
    custom_name: raw.custom_name ?? (raw.catalogue_item == null ? displayName : ''),
    custom_details: raw.custom_details ?? '',
    quantity: raw.quantity ?? 1,
    unit: raw.unit ?? '',
    unit_price: raw.estimated_unit_cost ?? raw.unit_price ?? null,
    line_total: raw.line_total ?? null,
    budget_details: raw.budget_details ?? null,
    notes: raw.notes ?? '',
    purpose: raw.purpose ?? '',
    requested_classification: raw.requested_classification ?? '',
    item_type: raw.item_type ?? null,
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
    routing_mode: raw.routing_mode,
    catalogue_workflow: raw.catalogue_workflow,
    campus: raw.campus ?? '',
    cost_centre: raw.cost_centre ?? '',
    budget_line_name: raw.budget_line_name ?? '',
    category: raw.category ?? '',
    selected_category: raw.selected_category ?? '',
    justification: raw.justification ?? '',
    required_date: raw.required_date ?? null,
    comments: raw.comments ?? '',
    department: raw.department ?? null,
    department_name: raw.department_name ?? null,
    section_name: raw.section_name ?? null,
    physical_campus_name: raw.physical_campus_name ?? null,
    request_type: raw.request_type ?? '',
    request_type_display: raw.request_type_display || requestKindLabel(raw.request_type, ''),
    status,
    status_display: raw.status_display ?? status,
    return_reason: raw.return_reason ?? raw.rejection_reason,
    returned_at: raw.returned_at ?? raw.rejected_at,
    can_review: raw.can_review ?? false,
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

function draftPayload(payload: DraftPayload | Partial<DraftPayload>) {
  const { status: _status, items, ...fields } = payload as DraftPayload & { status?: unknown };
  return {
    ...fields,
    ...(items
      ? {
          items: items.map((item) => {
            const catalogueItem = item.catalogue_item ?? null;
            return {
              ...(item.item_type ? { item_type: item.item_type } : {}),
              catalogue_item: catalogueItem,
              custom_name: catalogueItem === null ? (item.custom_name ?? '').trim() : (item.custom_name ?? ''),
              custom_details: item.custom_details ?? '',
              unit: item.unit ?? '',
              quantity: item.quantity,
              notes: item.notes ?? '',
              // The price typed in is the line's estimate; without it the line counts as zero.
              ...(item.unit_price != null && item.unit_price !== '' ? { estimated_unit_cost: String(item.unit_price) } : {}),
              ...(item.requested_classification ? { requested_classification: item.requested_classification } : {}),
            };
          }),
        }
      : {}),
  };
}

async function loadAttachments(id: number, signal?: AbortSignal, withoutAuth = false): Promise<RequisitionAttachment[]> {
  return listRecords<RequisitionAttachment>(`/api/requisitions/my/${id}/attachments/`, signal, withoutAuth);
}

export const requisitionsApi = {
  async listDrafts(signal?: AbortSignal, withoutAuth = false): Promise<RequisitionDraft[]> {
    const records = await listRecords<RawRequisition>(
      '/api/requisitions/my/?status=DRAFT&page_size=100',
      signal,
      withoutAuth,
    );
    return records.map(normalizeRequisition).filter((record) => record.status === 'DRAFT');
  },

  list: async (signal?: AbortSignal, withoutAuth = false) =>
    (await listRecords<RawRequisition>('/api/requisitions/my/?page_size=100', signal, withoutAuth)).map(normalizeRequisition),

  listAll: async (signal?: AbortSignal, withoutAuth = false) =>
    (await listRecords<RawRequisition>('/api/requisitions/?page_size=100', signal, withoutAuth)).map(normalizeRequisition),

  listApproved: async (signal?: AbortSignal, withoutAuth = false) =>
    (await listRecords<RawRequisition>('/api/requisitions/?status=APPROVED&page_size=100', signal, withoutAuth)).map(normalizeRequisition),

  listMine: (signal?: AbortSignal, withoutAuth = false) =>
    requisitionsApi.list(signal, withoutAuth),

  listEmergencies: (signal?: AbortSignal, withoutAuth = false) =>
    requisitionsApi.list(signal, withoutAuth).then((records) => records.filter((record) => record.is_emergency)),

  listReview: async (search = '', pageSize = 100, signal?: AbortSignal, withoutAuth = false) => {
    const query = new URLSearchParams({ page_size: String(pageSize) });
    if (search.trim()) query.set('search', search.trim());
    const records = await listRecords<RawRequisition>(`/api/requisitions/review/?${query}`, signal, withoutAuth);
    return records.map(normalizeRequisition);
  },

  listReviewHistory: async (signal?: AbortSignal) => {
    const records = await listRecords<RawRequisition>(
      '/api/requisitions/review/history/?page_size=100',
      signal,
    );
    return records.map(normalizeRequisition);
  },

  listFinanceHistory: async (signal?: AbortSignal) =>
    (await listRecords<RawRequisition>('/api/finance/review/?page_size=100&history=1', signal)).map(normalizeRequisition),

  listForReview: async (signal?: AbortSignal, withoutAuth = false, search = '') => {
    const query = new URLSearchParams({ page_size: '100' });
    if (search.trim()) query.set('search', search.trim());
    const records = await listRecords<RawRequisition>(`/api/finance/review/?${query}`, signal, withoutAuth);
    return records.map(normalizeRequisition);
  },

  listFinanceBudgetQueue: async (signal?: AbortSignal) =>
    (await listRecords<RawRequisition>('/api/finance/review/?page_size=100&summary=budget', signal)).map(normalizeRequisition),

  getFinanceReview: async (id: number, signal?: AbortSignal, withoutAuth = false) => {
    const apiRequest = withoutAuth ? requestWithoutAuth : request;
    return normalizeRequisition(await apiRequest<RawRequisition>(`/api/finance/review/${id}/`, { signal }));
  },

  validateFinanceBudget: async (id: number, withoutAuth = false) =>
    (withoutAuth ? requestWithoutAuth : request)<FinanceBudgetValidationRecord>(
      `/api/requisitions/${id}/finance-budget-validation/`, { method: 'POST' },
    ),

  financeReject: async (id: number, reason: string, withoutAuth = false) =>
    (withoutAuth ? requestWithoutAuth : request)<RawRequisition>(`/api/finance/review/${id}/reject/`, {
      method: 'POST', body: JSON.stringify({ reason }),
    }).then(normalizeRequisition),

  financeReturn: async (id: number, reason: string, withoutAuth = false) =>
    (withoutAuth ? requestWithoutAuth : request)<RawRequisition>(`/api/finance/review/${id}/return/`, {
      method: 'POST', body: JSON.stringify({ reason }),
    }).then(normalizeRequisition),

  listForBudgetHolderReview: async (signal?: AbortSignal, withoutAuth = false) => {
    return (await requisitionsApi.listReview('', 100, signal, withoutAuth)).filter(
      (record) => record.status === 'SUBMITTED' && record.can_review === true,
    );
  },

  get: async (id: number, signal?: AbortSignal, withoutAuth = false) => {
    const apiRequest = withoutAuth ? requestWithoutAuth : request;
    const record = normalizeRequisition(await apiRequest<RawRequisition>(`/api/requisitions/my/${id}/`, { signal }));
    record.attachments = await loadAttachments(id, signal, withoutAuth);
    return record;
  },

  // Shared requisition detail endpoint; unlike get(), this is not scoped to the owner-only /my/ route.
  getVisible: async (id: number, signal?: AbortSignal, withoutAuth = false) => {
    const apiRequest = withoutAuth ? requestWithoutAuth : request;
    return normalizeRequisition(await apiRequest<RawRequisition>(`/api/requisitions/${id}/`, { signal }));
  },

  getReview: async (id: number, signal?: AbortSignal, withoutAuth = false) => {
    const apiRequest = withoutAuth ? requestWithoutAuth : request;
    return normalizeRequisition(await apiRequest<RawRequisition>(`/api/requisitions/review/${id}/`, { signal }));
  },

  tracking: async (id: number, signal?: AbortSignal, withoutAuth = false) => {
    const apiRequest = withoutAuth ? requestWithoutAuth : request;
    const tracking = await apiRequest<RequisitionTracking>(`/api/requisitions/${id}/tracking/`, { signal });
    const normalizeReview = (review: RequisitionTrackingReview | null) =>
      review ? { ...review, decision: review.decision.toLowerCase() as 'approved' | 'rejected' } : null;
    return {
      ...tracking,
      latest_review: normalizeReview(tracking.latest_review),
      reviews: tracking.reviews?.map((review) => normalizeReview(review)!),
    };
  },

  approvalHistory: async (id: number, signal?: AbortSignal, withoutAuth = false) => {
    const apiRequest = withoutAuth ? requestWithoutAuth : request;
    return apiRequest<RequisitionApprovalHistory>(`/api/requisitions/${id}/approval-history/`, { signal });
  },

  approve: async (id: number, withoutAuth = false, comment = '') => {
    const apiRequest = withoutAuth ? requestWithoutAuth : request;
    return normalizeRequisition(await apiRequest<RawRequisition>(`/api/requisitions/${id}/approve/`, {
      method: 'POST',
      body: JSON.stringify({ comment }),
    }));
  },

  returnForRevision: async (id: number, reason: string, withoutAuth = false) => {
    const apiRequest = withoutAuth ? requestWithoutAuth : request;
    return normalizeRequisition(
      await apiRequest<RawRequisition>(`/api/requisitions/${id}/return/`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      }),
    );
  },

  reject: async (id: number, reason: string, withoutAuth = false) => {
    const apiRequest = withoutAuth ? requestWithoutAuth : request;
    return normalizeRequisition(
      await apiRequest<RawRequisition>(`/api/requisitions/${id}/reject/`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      }),
    );
  },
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

  getWorkflowRoute: async (id: number, signal?: AbortSignal, withoutAuth = false) =>
    (withoutAuth ? requestWithoutAuth : request)<WorkflowRoute>(`/api/workflow-routes/${id}/`, { signal }),

  createDraft: (payload: DraftPayload, withoutAuth = false, ownerScoped = false) =>
    (withoutAuth ? requestWithoutAuth : request)<RequisitionDraft>(ownerScoped ? '/api/requisitions/my/' : '/api/requisitions/', {
      method: 'POST',
      body: JSON.stringify(draftPayload(payload)),
    }).then(normalizeRequisition),

  submitDraft: (draftId: number, withoutAuth = false, ownerScoped = false) =>
    (withoutAuth ? requestWithoutAuth : request)<RequisitionDraft>(`/api/requisitions/${ownerScoped ? 'my/' : ''}${draftId}/submit/`, { method: 'POST' }),

  delegateDraft: (draftId: number, delegatedTo: number, note: string, withoutAuth = false) =>
    (withoutAuth ? requestWithoutAuth : request)<unknown>(`/api/requisitions/${draftId}/delegate/`, {
      method: 'POST',
      body: JSON.stringify({ delegated_to: delegatedTo, note }),
    }),

  updateDraft: (draftId: number, payload: Partial<DraftPayload>, withoutAuth = false, ownerScoped = false) =>
    (withoutAuth ? requestWithoutAuth : request)<RawRequisition>(`/api/requisitions/${ownerScoped ? 'my/' : ''}${draftId}/`, {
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
    withoutAuth = false,
  ) =>
    (withoutAuth ? requestWithoutAuth : request)<RawRequisition>(`/api/requisitions/${draft.id}/`, {
      method: 'PATCH',
      body: JSON.stringify(draftPayload({ items })),
    }).then(normalizeRequisition),

  listAttachments: loadAttachments,

  uploadAttachment: (id: number, file: File, withoutAuth = false) => {
    const body = new FormData();
    body.set('file', file);
    return (withoutAuth ? requestWithoutAuth : request)<RequisitionAttachment>(`/api/requisitions/my/${id}/attachments/`, {
      method: 'POST',
      body,
    });
  },

  deleteAttachment: (id: number, attachmentId: number, withoutAuth = false) =>
    (withoutAuth ? requestWithoutAuth : request)<void>(`/api/requisitions/my/${id}/attachments/${attachmentId}/`, { method: 'DELETE' }),

  deleteDraft: (draftId: number, withoutAuth = false) =>
    (withoutAuth ? requestWithoutAuth : request)<void>(`/api/requisitions/${draftId}/`, { method: 'DELETE' }),
  requestBudgetException: (id: number, reason: string) => request<RequisitionRecord>(`/api/requisitions/${id}/budget-exception/`, {
    method: 'POST', body: JSON.stringify({ reason }),
  }).then(normalizeRequisition),
};

/**
 * A catalogue request keeps one status while its groups move separately. The requester needs to
 * know when a group came back to them, and what happened to the follow-on requests once approved.
 */
export function requesterCatalogueStatus(
  record: RequisitionRecord,
  followOns: RequisitionRecord[] = [],
): RequisitionStatus {
  if (record.catalogue_workflow?.groups.some((group) => group.can_correct))
    return 'RETURNED_FOR_REVISION';
  if (record.routing_mode !== 'catalogue' || record.status !== 'COMPLETED') return record.status;
  const statuses = followOns.map((request) => request.status);
  if (statuses.includes('DISPUTED')) return 'DISPUTED';
  if (statuses.length && statuses.every((status) => status === 'VERIFIED')) return 'VERIFIED';
  if (statuses.length && statuses.every((status) => ['DELIVERED', 'VERIFIED'].includes(status)))
    return 'DELIVERED';
  return 'APPROVED';
}

/** Show each catalogue request once, standing for the follow-on requests it created. */
export function foldCatalogueRequests(records: RequisitionRecord[]): RequisitionRecord[] {
  const ids = new Set(records.map((record) => record.id));
  const followOns = new Map<number, RequisitionRecord[]>();
  const shown = records.filter((record) => {
    const parent = record.catalogue_parent;
    if (parent == null || !ids.has(parent)) return true;
    followOns.set(parent, [...(followOns.get(parent) ?? []), record]);
    return false;
  });
  return shown.map((record) => {
    const status = requesterCatalogueStatus(record, followOns.get(record.id));
    return status === record.status
      ? record
      : { ...record, status, status_display: requisitionStatus(status).label };
  });
}

/** The requester's list: catalogue requests folded, and legacy decisions stored as drafts resolved. */
export async function resolveRequesterVisibleStatuses(
  allRecords: RequisitionRecord[],
  signal?: AbortSignal,
): Promise<RequisitionRecord[]> {
  const records = foldCatalogueRequests(allRecords);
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
