import { listRecords } from '../../hooks/useApiCollection.ts';
import { request, requestWithoutAuth } from '../client.ts';
import type { NotificationRecord } from './notificationsModel.ts';
export {
  notificationIsCatalogue,
  notificationIsApprovalRequest,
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
  list: (signal?: AbortSignal, withoutAuth = false) =>
    listRecords<NotificationRecord>('/api/notifications/', signal, withoutAuth),
  markRead: (id: number, withoutAuth = false) =>
    (withoutAuth ? requestWithoutAuth : request)<NotificationRecord>(
      `/api/notifications/${id}/read/`,
      { method: 'POST' },
    ),
  markAllRead: (withoutAuth = false) =>
    (withoutAuth ? requestWithoutAuth : request)<{ updated: number }>(
      '/api/notifications/read-all/',
      { method: 'POST' },
    ),
};
