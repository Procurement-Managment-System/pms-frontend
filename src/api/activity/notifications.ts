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

export type FinanceNotification = NotificationRecord & {
  due_at: string | null;
  submission_at: string | null;
  action_required: boolean;
  is_overdue: boolean;
  urgency: 'normal' | 'high';
};

/** The calls the notifications and pending actions workspace needs from one feed. */
export interface WorkNotificationsApi {
  list: (signal?: AbortSignal) => Promise<FinanceNotification[]>;
  detail: (id: number, signal?: AbortSignal) => Promise<FinanceNotification>;
  markRead: (id: number) => Promise<FinanceNotification>;
  markAllRead: () => Promise<{ updated: number }>;
  open: (id: number) => Promise<FinanceNotification>;
}

/**
 * The signed-in user's own feed (`/api/notifications/`). The backend serializes it with the same
 * NotificationSerializer as the Finance feed, so it carries the deadline and urgency fields too.
 */
export const recipientNotificationsApi: WorkNotificationsApi = {
  list: (signal) => listRecords<FinanceNotification>('/api/notifications/', signal),
  detail: (id, signal) => request<FinanceNotification>(`/api/notifications/${id}/`, { signal }),
  markRead: (id) => request<FinanceNotification>(`/api/notifications/${id}/read/`, { method: 'POST' }),
  markAllRead: () => request<{ updated: number }>('/api/notifications/read-all/', { method: 'POST' }),
  open: (id) => request<FinanceNotification>(`/api/notifications/${id}/open/`, { method: 'POST' }),
};

export const financeNotificationsApi = {
  list: (signal?: AbortSignal) =>
    listRecords<FinanceNotification>('/api/finance/notifications/', signal),
  detail: (id: number, signal?: AbortSignal) =>
    request<FinanceNotification>(`/api/finance/notifications/${id}/`, { signal }),
  markRead: (id: number) =>
    request<FinanceNotification>(`/api/finance/notifications/${id}/read/`, { method: 'POST' }),
  markAllRead: () =>
    request<{ updated: number }>('/api/finance/notifications/read-all/', { method: 'POST' }),
  open: (id: number) =>
    request<FinanceNotification>(`/api/finance/notifications/${id}/open/`, { method: 'POST' }),
} satisfies WorkNotificationsApi;
