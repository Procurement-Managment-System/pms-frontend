import { listRecords } from '../../../hooks/useApiCollection';
import { request } from '../../../api/client';
import type { NotificationRecord } from './notificationsModel';
export { notificationRequisitionId } from './notificationsModel';
export type { NotificationRecord } from './notificationsModel';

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
