import { download, request } from '../client.ts';

export const discrepancyLabels = {
  DAMAGED: 'Damaged', WRONG_ITEM: 'Wrong item', OVER_DELIVERED: 'Too many delivered',
  UNDER_DELIVERED: 'Too few delivered', OTHER: 'Other',
};
export type DiscrepancyType = keyof typeof discrepancyLabels;
export interface DiscrepancyInput {
  type: DiscrepancyType;
  line?: number;
  quantity: number;
  description: string;
}
export interface DiscrepancyPhoto { id: number; original_name: string; size: number }
export interface Discrepancy extends DiscrepancyInput {
  id: number;
  status: 'OPEN' | 'RESOLVED';
  resolution_note: string;
  photos: DiscrepancyPhoto[];
}
export const supplierScoreCriteria = {
  delivery_timeliness: 'Delivery timeliness',
  quality: 'Quality',
  quantity_accuracy: 'Quantity accuracy',
  documentation: 'Documentation',
};
export type ScoreInput = Record<keyof typeof supplierScoreCriteria, number> & { comment: string };
export interface SupplierScore extends ScoreInput { overall: string; scored_at: string }

export function discrepancyPhotoError(file: File, existing: number): string {
  if (existing >= 5) return 'You can add up to five photos.';
  if (!file.size || file.size > 5 * 1024 * 1024) return 'Choose a photo up to 5 MB.';
  if (!/\.(jpe?g|png|webp)$/i.test(file.name) ||
      (file.type && !['image/jpeg', 'image/png', 'image/webp'].includes(file.type))) {
    return 'Choose a JPG, PNG or WEBP photo.';
  }
  return '';
}

export const receiptQualityApi = {
  discrepancies: (id: number, signal?: AbortSignal) => request<Discrepancy[]>(`/api/stores/receipts/${id}/discrepancies/`, { signal }),
  report: (id: number, body: DiscrepancyInput) => request<Discrepancy>(`/api/stores/receipts/${id}/discrepancies/`, {
    method: 'POST', body: JSON.stringify(body),
  }),
  uploadPhoto: (id: number, file: File) => {
    const body = new FormData();
    body.set('file', file);
    return request<DiscrepancyPhoto>(`/api/stores/discrepancies/${id}/photos/`, { method: 'POST', body });
  },
  downloadPhoto: (id: number, photo: DiscrepancyPhoto) =>
    download(`/api/stores/discrepancies/${id}/photos/${photo.id}/`, photo.original_name),
  resolve: (id: number, resolution_note: string) => request<Discrepancy>(`/api/stores/discrepancies/${id}/resolve/`, {
    method: 'PATCH', body: JSON.stringify({ resolution_note }),
  }),
  score: (id: number, signal?: AbortSignal) => request<SupplierScore>(`/api/stores/receipts/${id}/score/`, { signal }),
  saveScore: (id: number, score: ScoreInput) => request<SupplierScore>(`/api/stores/receipts/${id}/score/`, {
    method: 'POST', body: JSON.stringify(score),
  }),
};
