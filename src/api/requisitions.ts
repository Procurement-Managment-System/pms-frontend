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
  status: 'DRAFT' | 'SUBMITTED' | 'DELIVERED';
  status_display: string;
  delivery_verification_status?: 'PENDING' | 'CONFIRMED' | 'PROBLEM_REPORTED' | null;
  delivery_problem_report?: string;
  delivered_at?: string | null;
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

export interface CatalogueDraftItem {
  id: number;
  name: string;
  requestType: RequisitionType;
}

export const requisitionsApi = {
  listDrafts: (signal?: AbortSignal) =>
    listRecords<RequisitionDraft>('/api/requisitions/?status=DRAFT&page_size=100', signal),

  list: (signal?: AbortSignal) =>
    listRecords<RequisitionRecord>('/api/requisitions/?page_size=100', signal),

  get: (id: number, signal?: AbortSignal) =>
    request<RequisitionRecord>(`/api/requisitions/${id}/`, { signal }),

  getWorkflowRoute: (id: number, signal?: AbortSignal) =>
    request<WorkflowRoute>(`/api/workflow-routes/${id}/`, { signal }),

  async addCatalogueItem(
    item: CatalogueDraftItem,
    departmentId: number,
    drafts: RequisitionDraft[],
  ) {
    const draft = drafts.find(
      (entry) =>
        entry.status === 'DRAFT' &&
        entry.request_type === item.requestType &&
        entry.department === departmentId,
    );
    const existingItem = draft?.items.find((entry) => entry.catalogue_item === item.id);
    const items = draft
      ? draft.items.map((entry) =>
          entry.catalogue_item === item.id
            ? {
                catalogue_item: entry.catalogue_item,
                custom_name: entry.custom_name,
                quantity: entry.quantity + 1,
                notes: entry.notes,
              }
            : {
                catalogue_item: entry.catalogue_item,
                custom_name: entry.custom_name,
                quantity: entry.quantity,
                notes: entry.notes,
              },
        )
      : [];
    if (!existingItem)
      items.push({ catalogue_item: item.id, custom_name: '', quantity: 1, notes: '' });

    if (draft)
      return request<RequisitionDraft>(`/api/requisitions/${draft.id}/`, {
        method: 'PATCH',
        body: JSON.stringify({ items }),
      });

    return request<RequisitionDraft>('/api/requisitions/', {
      method: 'POST',
      body: JSON.stringify({
        title: `${item.requestType === 'goods' ? 'Goods' : 'Services'} requisition`,
        department: departmentId,
        request_type: item.requestType,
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
