import { useState } from 'react';
import { LuBell } from 'react-icons/lu';
import { notificationsApi, notificationRelatedRequisitionId, notifyNotificationsChanged, type NotificationRecord } from '../../api/activity/notifications.ts';
import { useApiCollection } from '../../hooks/useApiCollection.ts';

export function PurchaseRequestsNotifications({ onNotice }: { onNotice: (message: string) => void }) {
  const [open, setOpen] = useState(false);
  const notifications = useApiCollection<NotificationRecord>('/api/notifications/');
  const unreadCount = notifications.records.filter((item) => !item.is_read).length;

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
      window.location.href = `${url.pathname}${url.search}${url.hash}`;
    }
    else onNotice(item.message || item.title);
  }

  return <div className="dh-header-actions">
    <button className="purchase-bell" type="button" aria-label="Notifications" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
      <LuBell size={20} />{unreadCount > 0 && <b className="department-head-nav-badge">{unreadCount}</b>}
    </button>
    {open && <section className="dh-dropdown" aria-label="Notifications">
      <div className="dh-dropdown-title"><span>Notifications</span><button type="button" onClick={() => setOpen(false)} aria-label="Close notifications">×</button></div>
      {notifications.loading && !notifications.records.length ? <p className="dh-notifications-empty">Loading notifications…</p>
        : notifications.error && !notifications.records.length ? <p className="dh-notifications-empty">Notifications are unavailable.</p>
          : notifications.records.length ? notifications.records.slice(0, 8).map((item) => <button className="dh-notification-item" type="button" key={item.id} onClick={() => void openNotification(item)}>
            <LuBell size={17} /><span><strong>{item.title}</strong><br />{item.message}<small>{new Date(item.created_at).toLocaleString()}</small></span>{!item.is_read && <i aria-label="Unread" />}
          </button>) : <p className="dh-notifications-empty">You’re all caught up. No notifications yet.</p>}
    </section>}
  </div>;
}
