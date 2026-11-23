import { LuBellRing, LuCircleAlert } from 'react-icons/lu';
import type { PreviewRoleId } from '../../access/roleProfiles.ts';
import { notificationIsDelivery, notificationRelatedRequisitionId, type NotificationRecord } from '../../api/activity/notifications.ts';
import { formatDateTime } from '../../lib/format/index.ts';

type EventAlertRole = Extract<PreviewRoleId, 'department-head' | 'finance' | 'procurement-officer' | 'budget-holder'>;

const roleEvents: Record<EventAlertRole, Record<string, string>> = {
  'department-head': {
    approval_request: 'Approval required',
    specification_assigned: 'Specifications assigned',
    specification_returned: 'Specifications returned',
    delivered: 'Delivery recorded',
    general: 'Workflow update',
  },
  finance: {
    approval_request: 'Finance approval required',
    budget_exhaustion: 'Budget alert',
    po_issued: 'Purchase order issued',
    delivered: 'Delivery recorded',
    general: 'Finance workflow update',
  },
  'procurement-officer': {
    rfq_closing: 'RFQ closing',
    po_issued: 'Purchase order issued',
    delivery_expected: 'Delivery expected',
    delivery_delayed: 'Delivery delayed',
    contract_expiry: 'Contract expiry',
    supplier_performance: 'Supplier performance',
    procurement_config_changed: 'Procurement configuration changed',
    general: 'Procurement workflow update',
  },
  'budget-holder': {
    approval_request: 'Budget review required',
    budget_exhaustion: 'Budget alert',
    po_issued: 'Purchase order issued',
    general: 'Budget workflow update',
  },
};

const urgentEvents = new Set(['rfq_closing', 'budget_exhaustion', 'delivery_delayed']);

export function EventAlertsPanel({
  role,
  notifications,
  onOpenRequest,
  onOpenDelivery,
  onMarkRead,
  onOpenAlert,
  loading = false,
}: {
  role: EventAlertRole;
  notifications: NotificationRecord[];
  onOpenRequest: (id: number) => void;
  onOpenDelivery: (id: number) => void;
  onMarkRead: (notification: NotificationRecord) => void;
  onOpenAlert?: (notification: NotificationRecord) => void;
  loading?: boolean;
}) {
  const eventLabels = roleEvents[role];
  const alerts = notifications
    .filter((item) => !item.is_read && Object.hasOwn(eventLabels, item.event.trim().toLowerCase()))
    .slice(0, 6);

  function openRequest(item: NotificationRecord, requestId: number) {
    if (!item.is_read) onMarkRead(item);
    if (notificationIsDelivery(item)) onOpenDelivery(requestId);
    else onOpenRequest(requestId);
  }

  return (
    <section className="grid gap-3 rounded-xl border border-line bg-panel p-4" aria-label="Event alerts">
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <LuBellRing size={16} className="text-accent" aria-hidden="true" />
          <h2 className="m-0 text-sm font-bold text-content">Event alerts</h2>
        </div>
        <span className="text-[10px] text-muted">{alerts.filter((item) => !item.is_read).length} unread</span>
      </header>
      {loading ? <p className="m-0 text-xs text-muted" role="status">Loading event alerts…</p> : alerts.length ? (
        <ul className="m-0 grid list-none gap-2 p-0">
          {alerts.map((item) => {
            const event = item.event.trim().toLowerCase();
            const requestId = notificationRelatedRequisitionId(item);
            return (
              <li key={item.id} className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-line bg-surface/50 p-3">
                <div className="flex min-w-0 gap-2.5">
                  <LuCircleAlert size={15} className={`mt-0.5 shrink-0 ${urgentEvents.has(event) ? 'text-rose-500' : 'text-accent'}`} aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="m-0 text-xs font-semibold text-content">{eventLabels[event]} · {item.title}</p>
                    <p className="mb-0 mt-1 text-xs leading-5 text-muted">{item.message}</p>
                    <time className="mt-1 block text-[10px] text-muted" dateTime={item.created_at}>{formatDateTime(item.created_at)}</time>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {requestId !== null && <button type="button" className="text-xs font-semibold text-accent hover:underline" onClick={() => {
                    if (onOpenAlert) {
                      onOpenAlert(item);
                      return;
                    }
                    openRequest(item, requestId);
                  }}>{notificationIsDelivery(item) ? 'Review delivery' : 'Open request'}</button>}
                  {!item.is_read && <button type="button" className="text-xs font-semibold text-muted hover:text-content" onClick={() => onMarkRead(item)}>Mark read</button>}
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="m-0 text-xs leading-5 text-muted">No event alerts are available for this role yet. Alerts appear here when the connected workflow records one of these events.</p>
      )}
    </section>
  );
}
