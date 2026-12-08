import { useEffect, useRef, useState } from 'react';
import { LuBell } from 'react-icons/lu';
import { notificationsApi, notificationRelatedRequisitionId, notifyNotificationsChanged, type NotificationRecord } from '../../api/activity/notifications.ts';
import { useApiCollection } from '../../hooks/useApiCollection.ts';
import { playNotificationSound, prepareNotificationSound } from '../../services/notificationSound.ts';
import { formatDateTime } from '../../lib/format/index.ts';

export function PurchaseRequestsNotifications({ onNotice, enabled = true }: { onNotice: (message: string) => void; enabled?: boolean }) {
  const [open, setOpen] = useState(false);
  const notifications = useApiCollection<NotificationRecord>('/api/notifications/', enabled);
  const reloadNotifications = notifications.reload;
  const unreadCount = notifications.records.filter((item) => !item.is_read).length;
  const seenNotificationIds = useRef<Set<number> | null>(null);
  useEffect(() => {
    if (!enabled) return;
    prepareNotificationSound();
    const timer = window.setInterval(() => reloadNotifications(), 30_000);
    return () => window.clearInterval(timer);
  }, [enabled, reloadNotifications]);
  useEffect(() => {
    if (!enabled || notifications.loading || notifications.error) return;
    const ids = new Set(notifications.records.map((item) => item.id));
    if (seenNotificationIds.current === null) {
      seenNotificationIds.current = ids;
      return;
    }
    const receivedUnreadNotification = notifications.records.some(
      (item) => !item.is_read && !seenNotificationIds.current?.has(item.id),
    );
    seenNotificationIds.current = new Set([...(seenNotificationIds.current ?? []), ...ids]);
    if (receivedUnreadNotification) playNotificationSound();
  }, [enabled, notifications.error, notifications.loading, notifications.records]);

  async function openNotification(item: NotificationRecord) {
    setOpen(false);
    if (!item.is_read) {
      try { await notificationsApi.markRead(item.id); notifyNotificationsChanged(); }
      catch { onNotice('Could not mark the notification as read.'); }
    }
    const id = notificationRelatedRequisitionId(item);
    if (id !== null) {
      const url = new URL(window.location.href);
      url.pathname = `/department-head/requests/${id}`;
      url.searchParams.delete('view');
      url.searchParams.delete('request');
      url.searchParams.delete('budgetMetric');
      window.location.assign(`${url.pathname}${url.search}${url.hash}`);
    }
    else onNotice(item.message || item.title);
  }

  return <div className="relative">
    <button className="relative flex size-9 items-center justify-center rounded-md text-content hover:bg-table" type="button" aria-label="Notifications" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
      <LuBell size={20} />{unreadCount > 0 && <b className="absolute -right-1 -top-1 flex min-h-4 min-w-4 items-center justify-center rounded-full bg-[#f34e72] px-1 text-[9px] font-semibold leading-none text-white ring-2 ring-[var(--surface)]">{unreadCount > 99 ? '99+' : unreadCount}</b>}
    </button>
    {open && <section className="absolute right-0 top-[calc(100%+12px)] z-[60] max-h-[min(70vh,560px)] w-[min(360px,calc(100vw-24px))] overflow-auto rounded-xl border border-line bg-panel text-content shadow-xl" aria-label="Notifications">
      <div className="flex items-center justify-between border-b border-line px-4 py-3 text-sm font-semibold"><span>Notifications</span><button className="rounded p-1 text-muted hover:bg-table" type="button" onClick={() => setOpen(false)} aria-label="Close notifications">×</button></div>
      {notifications.loading && !notifications.records.length ? <p className="px-4 py-5 text-sm text-muted">Loading notifications…</p>
        : notifications.error && !notifications.records.length ? <p className="px-4 py-5 text-sm text-muted">Notifications are unavailable.</p>
          : !enabled ? <p className="dh-notifications-empty">Notifications are paused.</p>
            : notifications.records.length ? notifications.records.slice(0, 8).map((item) => <button className="flex w-full items-start gap-3 border-b border-line px-4 py-3 text-left text-xs hover:bg-table" type="button" key={item.id} onClick={() => void openNotification(item)}>
            <LuBell className="mt-0.5 shrink-0" size={17} /><span className="min-w-0"><strong className="font-semibold">{item.title}</strong><br />{item.message}<small className="mt-1 block text-muted">{formatDateTime(item.created_at)}</small></span>{!item.is_read && <i className="mt-1 size-2 shrink-0 rounded-full bg-accent" aria-label="Unread" />}
          </button>) : <p className="dh-notifications-empty">You’re all caught up. No notifications yet.</p>}
      <div className="border-t border-line px-4 py-3">
        <button
          className="w-full rounded-md px-3 py-2 text-center text-xs font-semibold text-accent hover:bg-table"
          type="button"
          onClick={() => {
            const url = new URL(window.location.href);
            url.pathname = '/department-head/notifications';
            url.search = '';
            window.location.assign(url.toString());
          }}
        >
          View all notifications
        </button>
      </div>
    </section>}
  </div>;
}
