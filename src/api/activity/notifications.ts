import { listRecords } from '../../hooks/useApiCollection.ts';
import { request } from '../client.ts';
import type { NotificationRecord } from './notificationsModel.ts';
export {
  notificationIsDelivery,
  notificationRelatedRequisitionId,
  notificationRequisitionId,
} from './notificationsModel.ts';
export type { NotificationRecord } from './notificationsModel.ts';

export function notifyNotificationsChanged() {
  window.dispatchEvent(
    new CustomEvent('greenhill:records-changed', {
      detail: { path: '/api/notifications/' },
    }),
  );
}

export const notificationsApi = {
  list: (signal?: AbortSignal) => listRecords<NotificationRecord>('/api/notifications/', signal),
  markRead: (id: number) =>
    request<NotificationRecord>(`/api/notifications/${id}/read/`, { method: 'POST' }),
  markAllRead: () =>
    request<{ updated: number }>('/api/notifications/read-all/', { method: 'POST' }),
};
