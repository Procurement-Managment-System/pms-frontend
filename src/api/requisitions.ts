import { listRecords } from '../hooks/useApiCollection';
import { request } from './client';

export type RequisitionType = 'goods' | 'services';

export interface RequisitionDraftItem {
  id: number;
  catalogue_item: number;
  catalogue_item_name: string;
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

export interface CatalogueDraftItem {
  id: number;
  name: string;
  requestType: RequisitionType;
}

export const requisitionsApi = {
  listDrafts: (signal?: AbortSignal) =>
    listRecords<RequisitionDraft>('/api/requisitions/?status=DRAFT&page_size=100', signal),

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
                quantity: entry.quantity + 1,
                notes: entry.notes,
              }
            : {
                catalogue_item: entry.catalogue_item,
                quantity: entry.quantity,
                notes: entry.notes,
              },
        )
      : [];
    if (!existingItem) items.push({ catalogue_item: item.id, quantity: 1, notes: '' });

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
    items: { catalogue_item: number; quantity: number; notes: string }[],
  ) {
    return request<RequisitionDraft>(`/api/requisitions/${draft.id}/`, {
      method: 'PATCH',
      body: JSON.stringify({ items }),
    });
  },

  deleteDraft: (draftId: number) =>
    request<void>(`/api/requisitions/${draftId}/`, { method: 'DELETE' }),
};
