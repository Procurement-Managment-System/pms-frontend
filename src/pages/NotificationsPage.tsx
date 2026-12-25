import { PageHeader } from '../design-system/index.ts';
import {
  adminConfigurationApi,
  type AdminConfigurationChange,
} from '../api/settings/systemSettings.ts';
import { useMemo, useState } from 'react';
import { useApiCollection } from '../hooks/useApiCollection.ts';
import { request } from '../api/client.ts';
import { ApiFeedback } from '../components/ui/ApiFeedback.tsx';
import { FinanceAlert } from '../components/finance/FinanceAlert.tsx';
import { FinanceStatusBadge } from '../components/finance/FinanceStatusBadge.tsx';
import { notificationClarificationId } from '../api/activity/notificationsModel.ts';
import { ClarificationDrawer } from '../components/Requests/ClarificationDrawer.tsx';
import { EventAlertsPanel } from '../components/activity/EventAlertsPanel.tsx';
import type { PreviewRoleId } from '../access/roleProfiles.ts';
import {
  notificationIsDelivery,
  notificationRelatedRequisitionId,
  notifyNotificationsChanged,
  type NotificationRecord,
} from '../api/activity/notifications.ts';
import {
  LuBell,
  LuCheck,
  LuCheckCheck,
  LuClipboardList,
  LuClock,
  LuFilter,
  LuPackage,
  LuSearch,
  LuShieldAlert,
  LuShoppingCart,
  LuTrash2,
  LuTruck,
  LuWallet,
  LuX,
} from 'react-icons/lu';
import { formatDateTime } from '../lib/format/index.ts';
import { Input } from '../design-system/ui/index.ts';

/** What a reviewer's decision did, in words: approval may still await other approvers. */
function decisionMessage(name: string, action: 'approve' | 'reject', status: string) {
  if (action === 'reject') return `"${name}" was rejected. The proposer has been told why.`;
  if (status === 'Approved') return `"${name}" was approved and is now live.`;
  return `Your approval of "${name}" is recorded. It is waiting for the other assigned approvers.`;
}

export function OrganisationApprovalRequests({
  catalogueOnly = false,
  financeVariant = false,
  departmentOnly = false,
  excludeCatalogue = false,
  excludeDepartments = false,
}: {
  catalogueOnly?: boolean;
  financeVariant?: boolean;
  departmentOnly?: boolean;
  excludeCatalogue?: boolean;
  /** Leave department proposals out (they have their own Department approvals tab). */
  excludeDepartments?: boolean;
} = {}) {
  const api = useApiCollection<AdminConfigurationChange>(
    catalogueOnly ? '/api/configuration/changes/?assigned=true&include_reviewed=true' : '/api/configuration/changes/?assigned=true&status=Pending%20review',
  );
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkNotice, setBulkNotice] = useState('');
  const [decisionNotice, setDecisionNotice] = useState('');
  async function review(id: string, action: 'approve' | 'reject') {
    const name = api.records.find((change) => change.id === id)?.record.name || 'This change';
    setDecisionNotice('');
    const saved = await api.run(() =>
      adminConfigurationApi.reviewChange(id, action, notes[id] || ''),
    );
    if (saved) {
      setDecisionNotice(decisionMessage(name, action, saved.status));
      api.reload();
      notifyNotificationsChanged();
      if (catalogueOnly) {
        for (const path of ['/api/frontend/categories/', '/api/catalogue/items/']) {
          window.dispatchEvent(new CustomEvent('greenhill:records-changed', { detail: { path } }));
        }
      }
      if (['Schools & departments', 'Cost centres', 'Budget lines'].includes(api.records.find((change) => change.id === id)?.tab || '')) {
        for (const path of [
          '/api/requisition-lookups/departments/',
          '/api/requisition-lookups/cost-centers/',
        ]) {
          window.dispatchEvent(new CustomEvent('greenhill:records-changed', { detail: { path } }));
        }
      }
    }
  }
  const records = api.records.filter((change) => {
    if (catalogueOnly) return change.tab === 'Catalogue & categories';
    if (departmentOnly)
      return change.tab === 'Schools & departments' && change.record.kind === 'Department';
    if (excludeDepartments && change.tab === 'Schools & departments' && change.record.kind === 'Department') return false;
    return !excludeCatalogue || change.tab !== 'Catalogue & categories';
  });
  const approvableCostCentres = records.filter((change) =>
    change.tab === 'Cost centres' && change.status === 'Pending review' && change.can_review,
  );
  async function approveCostCentres() {
    if (bulkBusy || api.busy || api.loading || !approvableCostCentres.length) return;
    setBulkBusy(true);
    setBulkNotice('');
    const failures: string[] = [];
    let approved = 0;
    for (const change of approvableCostCentres) {
      try {
        await adminConfigurationApi.reviewChange(change.id, 'approve');
        approved += 1;
      } catch {
        failures.push(change.record.name || change.record.code || String(change.id));
      }
    }
    setBulkNotice(`${approved} cost centre approvals recorded.${failures.length ? ` Could not approve: ${failures.join(', ')}. Review and retry these individually.` : ''}`);
    setBulkBusy(false);
    api.reload();
    notifyNotificationsChanged();
    for (const path of ['/api/requisition-lookups/cost-centers/', '/api/configuration/workspace/']) {
      window.dispatchEvent(new CustomEvent('greenhill:records-changed', { detail: { path } }));
    }
  }
  // Appears only once it has something to show, so it does not flash while loading.
  if (!catalogueOnly && !departmentOnly && !api.error && !records.length && !bulkNotice) return null;
  return (
    <section
      className={`mb-6 rounded-xl border border-line bg-panel p-4 ${financeVariant ? 'finance-organisation-approvals' : ''}`}
      aria-label={departmentOnly ? 'Department approvals' : 'Configuration approvals'}
    >
      <h2>
        {catalogueOnly
          ? 'Category approvals and decisions'
          : departmentOnly
            ? 'Department approvals'
            : 'Assigned approvals'}
      </h2>
      {approvableCostCentres.length > 0 && (
        <button type="button" className="secondary-button mt-3" disabled={api.busy || api.loading || bulkBusy} onClick={() => void approveCostCentres()}>
          {bulkBusy ? 'Recording approvals...' : `Approve all cost centres (${approvableCostCentres.length})`}
        </button>
      )}
      {bulkNotice && <p role="status" className="mt-3 text-sm">{bulkNotice}</p>}
      {decisionNotice && !api.busy && (financeVariant
        ? <FinanceAlert tone="success">{decisionNotice}</FinanceAlert>
        : <p role="status" className="mt-3 text-sm">{decisionNotice}</p>)}
      {financeVariant ? <>
        {(api.loading || api.busy) && <FinanceAlert tone="info">{api.loading ? 'Loading approval records…' : 'Saving approval…'}</FinanceAlert>}
        {api.error && <FinanceAlert tone="error">{api.error} <button type="button" className="ml-2 underline" onClick={api.reload}>Retry loading</button></FinanceAlert>}
      </> : <ApiFeedback {...api} />}
      {catalogueOnly && !api.loading && !records.length && <p className="text-sm text-muted">No category changes have been sent for Finance review.</p>}
      {departmentOnly && !api.loading && !api.error && !records.length && (
        <p className="text-sm text-muted">No department proposals are currently assigned to you.</p>
      )}
      {records.map((change) => (
        <article key={change.id} className="mt-4 rounded-lg border border-line p-4">
          <h3>{change.record.name}</h3>
          <p>
            {catalogueOnly ? 'Category' : change.record.kind || change.tab} · Added by {change.proposed_by_name} ·{' '}
            {change.approval_route}
          </p>
          <dl className="grid gap-3 sm:grid-cols-2">
            {Object.entries({
              Code: change.record.code,
              [catalogueOnly ? 'Category scope' : 'School']: change.record.scope,
              'Effective date': change.effective,
              ...(catalogueOnly ? {'Category type': change.record.details?.type} : {
                [change.tab === 'Cost centres' || change.tab === 'Budget lines' ? 'Budget Holder' : change.record.kind === 'School' ? 'Head of school' : 'Department head']: change.record.owner,
              }),
              ...(change.record.budget != null ? { Amount: change.record.budget } : {}),
              [change.record.kind === 'School' ? 'Delivery address' : 'Description']:
                change.record.value,
              'Phone number': change.record.details?.phone,
              'Reason for change': change.reason,
              ...(catalogueOnly ? {'Reviewed by': change.reviewed_by_name, 'Decision note': change.review_note} : {}),
            })
              .filter(([, value]) => value)
              .map(([label, value]) => (
                <div key={label}>
                  <dt className="text-muted">{label}</dt>
                  <dd className="m-0 break-words">{String(value)}</dd>
                </div>
              ))}
          </dl>
          {financeVariant && catalogueOnly && <p className="mb-0 mt-3"><FinanceStatusBadge status={change.status}/></p>}
          {change.can_review && (
            <div className="mt-4 grid gap-3">
              <label className="grid gap-2">
                Review note
                <Input

                  value={notes[change.id] || ''}
                  onChange={(event) => setNotes({ ...notes, [change.id]: event.target.value })} />
              </label>
              <div className="flex flex-wrap gap-3">
                <button
                  className="primary-button"
                  disabled={api.busy || bulkBusy}
                  onClick={() => void review(change.id, 'approve')}
                >
                  Approve
                </button>
                <button
                  className="secondary-button"
                  disabled={api.busy || bulkBusy || !notes[change.id]?.trim()}
                  onClick={() => void review(change.id, 'reject')}
                >
                  Reject
                </button>
              </div>
            </div>
          )}
        </article>
      ))}
    </section>
  );
}

export function ApiNotificationsList({
  onOpenRequest,
  onOpenDelivery,
  eventRole,
  showAssignedApprovals = true,
  pageHeading = false,
}: {
  onOpenRequest: (id: number) => void;
  onOpenDelivery: (id: number) => void;
  eventRole?: Extract<PreviewRoleId, 'reviewer' | 'finance' | 'procurement-officer' | 'budget-holder'>;
  showAssignedApprovals?: boolean;
  pageHeading?: boolean;
}) {
  const api = useApiCollection<NotificationRecord>('/api/notifications/');
  const unreadNotifications = api.records.filter((item) => !item.is_read);
  const [clarificationId, setClarificationId] = useState<number | null>(null);
  async function mark(path: string) {
    const saved = await api.run(async () => {
      await request(path, { method: 'POST' });
      return true;
    });
    if (saved) {
      notifyNotificationsChanged();
    }
  }
  const markAll = (
    <button
      type="button"
      className="text-button notification-mark-read"
      disabled={api.busy || api.loading || !unreadNotifications.length}
      onClick={() => mark('/api/notifications/read-all/')}
    >
      Mark all as read
    </button>
  );
  return (
    <>
      {pageHeading && <PageHeader title="Notifications" actions={markAll} className="mb-4" />}
      {showAssignedApprovals && <OrganisationApprovalRequests />}
      {!pageHeading && <div className="card-heading justify-end">{markAll}</div>}
      <ApiFeedback {...api} />
      {eventRole && <EventAlertsPanel
        role={eventRole}
        notifications={unreadNotifications}
        loading={api.loading}
        onOpenRequest={onOpenRequest}
        onOpenDelivery={onOpenDelivery}
        onMarkRead={(item) => void mark(`/api/notifications/${item.id}/read/`)}
      />}
      {!api.loading && !unreadNotifications.length && <p>You're all caught up. No unread notifications.</p>}
      <div className="api-record-list">
        {unreadNotifications.map((item) => (
          <article key={item.id}>
            <div>
              <strong>
                {item.title}
                {notificationRelatedRequisitionId(item) !== null && (
                  <span className="ml-2 rounded-full bg-emerald-500/10 px-2 py-0.5 text-xs text-emerald-700 dark:text-emerald-300">
                    {notificationIsDelivery(item) ? 'Delivery' : 'Requisition'}
                  </span>
                )}
              </strong>
              <p>{item.message}</p>
              <small>{formatDateTime(item.created_at)}</small>
            </div>
            {notificationClarificationId(item) !== null && (
              <button
                className="text-button"
                onClick={() => {
                  if (!item.is_read) void mark(`/api/notifications/${item.id}/read/`);
                  setClarificationId(notificationClarificationId(item));
                }}
              >
                Open question
              </button>
            )}
            {notificationRelatedRequisitionId(item) !== null && (
              <button
                className="text-button"
                onClick={() => {
                  const requisitionId = notificationRelatedRequisitionId(item);
                  if (requisitionId !== null) {
                    if (!item.is_read) void mark(`/api/notifications/${item.id}/read/`);
                    if (notificationIsDelivery(item)) onOpenDelivery(requisitionId);
                    else onOpenRequest(requisitionId);
                  }
                }}
              >
                {notificationIsDelivery(item) ? 'Review delivery' : 'View requisition'}
              </button>
            )}
            {!item.is_read && (
              <button
                className="text-button notification-mark-read"
                disabled={api.busy}
                onClick={() => mark(`/api/notifications/${item.id}/read/`)}
              >
                Mark as read
              </button>
            )}
          </article>
        ))}
      </div>
      {clarificationId !== null && (
        <ClarificationDrawer
          key={clarificationId}
          id={clarificationId}
          onClose={() => setClarificationId(null)}
        />
      )}
    </>
  );
}

type NotificationType =
  'Requisition' | 'Approval' | 'Budget' | 'Purchase Order' | 'Delivery' | 'Supplier' | 'System';

type NotificationItem = {
  id: number;
  title: string;
  message: string;
  type: NotificationType;
  time: string;
  dateGroup: 'Today' | 'Yesterday' | 'Earlier';
  read: boolean;
  important: boolean;
  reference: string;
};

type FilterType = 'All' | 'Unread' | 'Read' | 'Important';

const initialNotifications: NotificationItem[] = [
  {
    id: 1,
    title: 'Requisition awaiting approval',
    message: 'A science laboratory equipment requisition requires your review and approval.',
    type: 'Approval',
    time: '10 minutes ago',
    dateGroup: 'Today',
    read: false,
    important: true,
    reference: 'REQ-2026-001',
  },
  {
    id: 2,
    title: 'Budget validation completed',
    message: 'The Finance team has completed the budget validation for an IT equipment request.',
    type: 'Budget',
    time: '35 minutes ago',
    dateGroup: 'Today',
    read: false,
    important: false,
    reference: 'REQ-2026-002',
  },
  {
    id: 3,
    title: 'Purchase order ready for review',
    message: 'A purchase order for office supplies is ready for the procurement team to review.',
    type: 'Purchase Order',
    time: '1 hour ago',
    dateGroup: 'Today',
    read: false,
    important: true,
    reference: 'PO-2026-014',
  },
  {
    id: 4,
    title: 'Delivery received',
    message:
      'The Stores team has recorded a delivery. Please review the goods received information.',
    type: 'Delivery',
    time: '2 hours ago',
    dateGroup: 'Today',
    read: true,
    important: false,
    reference: 'GRN-2026-008',
  },
  {
    id: 5,
    title: 'Supplier quotation received',
    message: 'A supplier quotation is available for the open request for quotation.',
    type: 'Supplier',
    time: '3 hours ago',
    dateGroup: 'Today',
    read: false,
    important: false,
    reference: 'RFQ-2026-006',
  },
  {
    id: 6,
    title: 'Requisition returned for revision',
    message: 'A requisition has been returned. Review the comments and make the required changes.',
    type: 'Requisition',
    time: 'Yesterday',
    dateGroup: 'Yesterday',
    read: true,
    important: true,
    reference: 'REQ-2026-004',
  },
  {
    id: 7,
    title: 'Delivery confirmation required',
    message: 'Please confirm the quantities and condition of the goods delivered to the campus.',
    type: 'Delivery',
    time: 'Yesterday',
    dateGroup: 'Yesterday',
    read: false,
    important: false,
    reference: 'GRN-2026-007',
  },
  {
    id: 8,
    title: 'System security reminder',
    message: 'Review your account security and ensure your access permissions are up to date.',
    type: 'System',
    time: '2 days ago',
    dateGroup: 'Earlier',
    read: true,
    important: false,
    reference: 'SYS-2026-003',
  },
  {
    id: 9,
    title: 'New requisition submitted',
    message:
      'A new requisition has been submitted and is waiting for the procurement review process.',
    type: 'Requisition',
    time: '3 days ago',
    dateGroup: 'Earlier',
    read: true,
    important: false,
    reference: 'REQ-2026-003',
  },
];

const filters: FilterType[] = ['All', 'Unread', 'Read', 'Important'];

function getNotificationIcon(type: NotificationType) {
  switch (type) {
    case 'Requisition':
      return LuClipboardList;
    case 'Approval':
      return LuCheckCheck;
    case 'Budget':
      return LuWallet;
    case 'Purchase Order':
      return LuShoppingCart;
    case 'Delivery':
      return LuTruck;
    case 'Supplier':
      return LuPackage;
    case 'System':
      return LuShieldAlert;
    default:
      return LuBell;
  }
}

function getTypeColor(type: NotificationType) {
  switch (type) {
    case 'Approval':
      return 'text-brand-400 bg-brand-500/10';
    case 'Budget':
      return 'text-amber-400 bg-amber-500/10';
    case 'Purchase Order':
      return 'text-blue-400 bg-blue-500/10';
    case 'Delivery':
      return 'text-emerald-400 bg-emerald-500/10';
    case 'Supplier':
      return 'text-cyan-400 bg-cyan-500/10';
    case 'System':
      return 'text-rose-400 bg-rose-500/10';
    default:
      return 'text-brand-blue-400 bg-brand-blue-500/10';
  }
}

type NotificationsPageProps = {
  dark: boolean;
};

export function NotificationsPage({ dark }: NotificationsPageProps) {
  const [notifications, setNotifications] = useState<NotificationItem[]>(initialNotifications);

  const [activeFilter, setActiveFilter] = useState<FilterType>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedNotification, setSelectedNotification] = useState<NotificationItem | null>(null);
  const [showUnreadOnly, setShowUnreadOnly] = useState(false);

  const unreadCount = notifications.filter((item) => !item.read).length;
  const readCount = notifications.filter((item) => item.read).length;
  const importantCount = notifications.filter((item) => item.important).length;

  const filteredNotifications = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return notifications.filter((item) => {
      const matchesSearch =
        !query ||
        item.title.toLowerCase().includes(query) ||
        item.message.toLowerCase().includes(query) ||
        item.reference.toLowerCase().includes(query) ||
        item.type.toLowerCase().includes(query);

      const matchesFilter =
        activeFilter === 'All' ||
        (activeFilter === 'Unread' && !item.read) ||
        (activeFilter === 'Read' && item.read) ||
        (activeFilter === 'Important' && item.important);

      return matchesSearch && matchesFilter && (!showUnreadOnly || !item.read);
    });
  }, [notifications, activeFilter, searchQuery, showUnreadOnly]);

  const groupedNotifications = useMemo(() => {
    const groups: Record<string, NotificationItem[]> = {};

    filteredNotifications.forEach((item) => {
      if (!groups[item.dateGroup]) {
        groups[item.dateGroup] = [];
      }

      groups[item.dateGroup].push(item);
    });

    return groups;
  }, [filteredNotifications]);

  const markAsRead = (id: number) => {
    setNotifications((current) =>
      current.map((item) => (item.id === id ? { ...item, read: true } : item)),
    );

    setSelectedNotification((current) =>
      current?.id === id ? { ...current, read: true } : current,
    );
  };

  const markAllAsRead = () => {
    setNotifications((current) => current.map((item) => ({ ...item, read: true })));

    setSelectedNotification((current) => (current ? { ...current, read: true } : null));
  };

  const toggleImportant = (id: number) => {
    setNotifications((current) =>
      current.map((item) => (item.id === id ? { ...item, important: !item.important } : item)),
    );

    setSelectedNotification((current) => {
      if (!current || current.id !== id) return current;

      return { ...current, important: !current.important };
    });
  };

  const deleteNotification = (id: number) => {
    setNotifications((current) => current.filter((item) => item.id !== id));

    setSelectedNotification((current) => (current?.id === id ? null : current));
  };

  const openNotification = (item: NotificationItem) => {
    setSelectedNotification(item);

    if (!item.read) {
      markAsRead(item.id);
    }
  };

  const clearSearchAndFilters = () => {
    setSearchQuery('');
    setActiveFilter('All');
    setShowUnreadOnly(false);
  };

  const pageText = dark ? 'text-slate-100' : 'text-content';
  const mutedText = dark ? 'text-content' : 'text-content';
  const subtleText = dark ? 'text-content' : 'text-content';

  const panelClass = dark ? 'border-[#343B52] bg-[#20263A]' : 'border-slate-200 bg-white';

  const inputClass = dark
    ? 'border-[#3A4159] bg-[#171B2B] text-white placeholder:text-content'
    : 'border-slate-300 bg-white text-content placeholder:text-content';

  const inactiveFilterClass = dark
    ? 'bg-[#282E43] text-content hover:bg-[#343B52] hover:text-white'
    : 'bg-slate-100 text-content hover:bg-slate-200 hover:text-content';

  const dividerClass = dark ? 'border-[#343B52]' : 'border-slate-200';

  return (
    <div
      className={`w-full min-w-0 px-4 py-5 transition-colors duration-200 sm:px-6 lg:px-7 ${
        dark ? 'bg-[#171B2B]' : 'bg-slate-50'
      } ${pageText}`}
    >
      <div className="mx-auto w-full max-w-7xl space-y-6 pb-8">
        {/* Page heading */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className={`mt-2 text-sm ${mutedText}`}>
              Stay updated on requisitions, approvals, budgets, and deliveries.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowUnreadOnly((current) => !current)}
              className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-medium transition ${
                showUnreadOnly
                  ? 'border-brand-400 bg-brand-500/15 text-brand-600 dark:text-brand-300'
                  : `${panelClass} ${mutedText} ${
                      dark ? 'hover:bg-[#282E43]' : 'hover:bg-slate-50'
                    }`
              }`}
            >
              <LuFilter size={16} />
              {showUnreadOnly ? 'Showing unread' : 'Unread only'}
            </button>

            <button
              type="button"
              onClick={markAllAsRead}
              disabled={unreadCount === 0}
              className="inline-flex items-center gap-2 rounded-lg bg-brand-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <LuCheckCheck size={16} />
              Mark all as read
            </button>
          </div>
        </div>

        {/* Notification content */}
        <section
          className={`overflow-hidden rounded-2xl border shadow-sm transition-colors duration-200 ${panelClass}`}
        >
          {/* Search */}
          <div className={`border-b p-4 sm:p-5 ${dividerClass}`}>
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <h2 className={`text-lg font-semibold ${dark ? 'text-white' : 'text-content'}`}>
                  All notifications
                </h2>
                <p className={`mt-1 text-sm ${mutedText}`}>
                  {filteredNotifications.length} notification
                  {filteredNotifications.length === 1 ? '' : 's'} displayed
                </p>
              </div>

              <div className="relative w-full lg:max-w-md">
                <LuSearch
                  size={18}
                  className={`absolute left-3.5 top-1/2 -translate-y-1/2 ${subtleText}`}
                />

                <input
                  type="search"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="Search notifications..."
                  aria-label="Search notifications"
                  className={`w-full rounded-lg border py-3 pl-11 pr-4 text-sm outline-none transition focus:border-brand-400 focus:ring-2 focus:ring-brand-400/20 ${inputClass}`}
                />
              </div>
            </div>

            {/* Filters */}
            <div className="mt-5 flex flex-wrap gap-2">
              {filters.map((filter) => {
                const count =
                  filter === 'All'
                    ? notifications.length
                    : filter === 'Unread'
                      ? unreadCount
                      : filter === 'Read'
                        ? readCount
                        : importantCount;

                return (
                  <button
                    key={filter}
                    type="button"
                    onClick={() => setActiveFilter(filter)}
                    className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition ${
                      activeFilter === filter ? 'bg-brand-500 text-white' : inactiveFilterClass
                    }`}
                  >
                    {filter}
                    <span
                      className={`rounded-md px-1.5 py-0.5 text-xs ${
                        activeFilter === filter
                          ? 'bg-white/15 text-white'
                          : dark
                            ? 'bg-[#171B2B] text-content'
                            : 'bg-white text-content'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Notification list */}
          <div>
            {Object.keys(groupedNotifications).length > 0 ? (
              Object.entries(groupedNotifications).map(([group, items]) => (
                <div key={group}>
                  <div
                    className={`sticky top-0 z-10 border-b px-5 py-3 ${dividerClass} ${
                      dark ? 'bg-[#252B40]' : 'bg-slate-100'
                    }`}
                  >
                    <h3 className={`text-xs font-semibold uppercase tracking-wider ${mutedText}`}>
                      {group}
                    </h3>
                  </div>

                  <div className={`divide-y ${dark ? 'divide-[#343B52]' : 'divide-slate-200'}`}>
                    {items.map((item) => {
                      const Icon = getNotificationIcon(item.type);

                      return (
                        <article
                          key={item.id}
                          className={`group flex gap-3 px-4 py-5 transition sm:gap-4 sm:px-5 ${
                            dark ? 'hover:bg-[#282E43]' : 'hover:bg-slate-50'
                          } ${
                            !item.read ? (dark ? 'bg-brand-400/[0.035]' : 'bg-brand-50/70') : ''
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => openNotification(item)}
                            aria-label={`Open ${item.title}`}
                            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${getTypeColor(
                              item.type,
                            )}`}
                          >
                            <Icon size={20} />
                          </button>

                          <button
                            type="button"
                            onClick={() => openNotification(item)}
                            className="min-w-0 flex-1 text-left"
                          >
                            <div className="flex flex-wrap items-center gap-2">
                              <h4
                                className={`text-sm ${
                                  item.read
                                    ? dark
                                      ? 'font-medium text-slate-300'
                                      : 'font-medium text-content'
                                    : dark
                                      ? 'font-semibold text-white'
                                      : 'font-semibold text-content'
                                }`}
                              >
                                {item.title}
                              </h4>

                              {!item.read && <span className="h-2 w-2 rounded-full bg-brand-500" />}

                              {item.important && (
                                <span className="rounded-md bg-rose-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-rose-500">
                                  Important
                                </span>
                              )}
                            </div>

                            <p className={`mt-1.5 line-clamp-2 text-sm leading-6 ${mutedText}`}>
                              {item.message}
                            </p>

                            <div
                              className={`mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs ${subtleText}`}
                            >
                              <span className="inline-flex items-center gap-1.5">
                                <LuClock size={13} />
                                {item.time}
                              </span>

                              <span
                                className={`rounded-md px-2 py-1 ${
                                  dark
                                    ? 'bg-[#171B2B] text-content'
                                    : 'bg-slate-100 text-content'
                                }`}
                              >
                                {item.type}
                              </span>

                              <span>{item.reference}</span>
                            </div>
                          </button>

                          {/* Actions */}
                          <div className="flex shrink-0 flex-col items-center gap-2 sm:flex-row sm:items-start">
                            <button
                              type="button"
                              title={item.important ? 'Remove important flag' : 'Mark as important'}
                              aria-label={
                                item.important ? 'Remove important flag' : 'Mark as important'
                              }
                              onClick={() => toggleImportant(item.id)}
                              className={`rounded-lg p-2 transition ${
                                dark ? 'hover:bg-[#343B52]' : 'hover:bg-slate-200'
                              } ${
                                item.important
                                  ? 'text-amber-500'
                                  : `${subtleText} hover:text-amber-500`
                              }`}
                            >
                              <LuShieldAlert size={17} />
                            </button>

                            <button
                              type="button"
                              title={item.read ? 'Already read' : 'Mark as read'}
                              aria-label={`Mark ${item.title} as read`}
                              disabled={item.read}
                              onClick={() => markAsRead(item.id)}
                              className={`rounded-lg p-2 transition disabled:cursor-default disabled:opacity-30 ${
                                dark
                                  ? 'text-content hover:bg-[#343B52] hover:text-emerald-400'
                                  : 'text-content hover:bg-slate-200 hover:text-emerald-600'
                              }`}
                            >
                              <LuCheck size={17} />
                            </button>

                            <button
                              type="button"
                              title="Delete notification"
                              aria-label={`Delete ${item.title}`}
                              onClick={() => deleteNotification(item.id)}
                              className="rounded-lg p-2 text-content transition hover:bg-rose-500/10 hover:text-rose-500"
                            >
                              <LuTrash2 size={17} />
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </div>
              ))
            ) : (
              <div className="flex flex-col items-center px-6 py-16 text-center">
                <div
                  className={`flex h-14 w-14 items-center justify-center rounded-2xl ${
                    dark ? 'bg-[#282E43] text-content' : 'bg-slate-100 text-content'
                  }`}
                >
                  <LuBell size={26} />
                </div>

                <h3
                  className={`mt-4 text-base font-semibold ${
                    dark ? 'text-white' : 'text-content'
                  }`}
                >
                  No notifications found
                </h3>

                <p className={`mt-2 max-w-sm text-sm leading-6 ${mutedText}`}>
                  There are no notifications matching your search or selected filter.
                </p>

                <button
                  type="button"
                  onClick={clearSearchAndFilters}
                  className="mt-5 rounded-lg bg-brand-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-600"
                >
                  Clear filters
                </button>
              </div>
            )}
          </div>

          {/* Bottom bar */}
          <div
            className={`flex flex-col gap-3 border-t px-5 py-4 sm:flex-row sm:items-center sm:justify-between ${dividerClass}`}
          >
            <p className={`text-xs ${subtleText}`}>
              Showing {filteredNotifications.length} of {notifications.length} notifications
            </p>

            <button
              type="button"
              onClick={clearSearchAndFilters}
              className={`self-start text-sm font-medium text-brand-400 transition sm:self-auto ${
                dark ? 'hover:text-white' : 'hover:text-brand-700'
              }`}
            >
              Reset search and filters
            </button>
          </div>
        </section>

        {/* Notification details dialog */}
        {selectedNotification && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
            onClick={() => setSelectedNotification(null)}
          >
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="notification-detail-title"
              onClick={(event) => event.stopPropagation()}
              className={`w-full max-w-lg rounded-2xl border shadow-2xl transition-colors duration-200 ${
                dark ? 'border-[#3A4159] bg-[#20263A]' : 'border-slate-200 bg-white'
              }`}
            >
              <div
                className={`flex items-center justify-between border-b px-5 py-4 ${dividerClass}`}
              >
                <h2 className={`text-base font-semibold ${dark ? 'text-white' : 'text-content'}`}>
                  Notification details
                </h2>

                <button
                  type="button"
                  onClick={() => setSelectedNotification(null)}
                  aria-label="Close notification details"
                  className={`rounded-lg p-2 transition ${
                    dark
                      ? 'text-content hover:bg-[#343B52] hover:text-white'
                      : 'text-content hover:bg-slate-100 hover:text-content'
                  }`}
                >
                  <LuX size={18} />
                </button>
              </div>

              <div className="space-y-5 p-5">
                {(() => {
                  const Icon = getNotificationIcon(selectedNotification.type);

                  return (
                    <div className="flex items-start gap-3">
                      <div
                        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${getTypeColor(
                          selectedNotification.type,
                        )}`}
                      >
                        <Icon size={22} />
                      </div>

                      <div className="min-w-0 flex-1">
                        <h3
                          id="notification-detail-title"
                          className={`text-lg font-semibold ${
                            dark ? 'text-white' : 'text-content'
                          }`}
                        >
                          {selectedNotification.title}
                        </h3>

                        <p className={`mt-2 text-sm leading-6 ${mutedText}`}>
                          {selectedNotification.message}
                        </p>
                      </div>
                    </div>
                  );
                })()}

                <div
                  className={`space-y-3 rounded-xl border p-4 ${
                    dark ? 'border-[#343B52] bg-[#171B2B]' : 'border-slate-200 bg-slate-50'
                  }`}
                >
                  <DetailRow label="Reference" value={selectedNotification.reference} dark={dark} />
                  <DetailRow label="Category" value={selectedNotification.type} dark={dark} />
                  <DetailRow label="Received" value={selectedNotification.time} dark={dark} />
                  <DetailRow
                    label="Status"
                    value={selectedNotification.read ? 'Read' : 'Unread'}
                    dark={dark}
                  />
                  <DetailRow
                    label="Priority"
                    value={selectedNotification.important ? 'Important' : 'Normal'}
                    dark={dark}
                  />
                </div>

                <div className="flex flex-wrap justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => toggleImportant(selectedNotification.id)}
                    className={`rounded-lg border px-4 py-2.5 text-sm font-medium transition ${
                      dark
                        ? 'border-[#3A4159] text-slate-300 hover:bg-[#282E43]'
                        : 'border-slate-300 text-content hover:bg-slate-100'
                    }`}
                  >
                    {selectedNotification.important ? 'Remove importance' : 'Mark important'}
                  </button>

                  <button
                    type="button"
                    onClick={() => deleteNotification(selectedNotification.id)}
                    className="inline-flex items-center gap-2 rounded-lg border border-rose-500/30 px-4 py-2.5 text-sm font-medium text-rose-500 transition hover:bg-rose-500/10"
                  >
                    <LuTrash2 size={16} />
                    Delete
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedNotification(null)}
                    className="rounded-lg bg-brand-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-600"
                  >
                    Close
                  </button>
                </div>
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}

type DetailRowProps = {
  label: string;
  value: string;
  dark: boolean;
};

function DetailRow({ label, value, dark }: DetailRowProps) {
  return (
    <div className="flex items-start justify-between gap-4">
      <span className="text-sm text-content">{label}</span>

      <span
        className={`break-all text-right text-sm font-medium ${
          dark ? 'text-slate-200' : 'text-content'
        }`}
      >
        {value}
      </span>
    </div>
  );
}
