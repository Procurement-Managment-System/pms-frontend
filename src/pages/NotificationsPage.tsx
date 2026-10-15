
import { useMemo, useState } from 'react';
import {
  LuBell,
  LuCheck,
  LuCheckCheck,
  LuChevronRight,
  LuClipboardList,
  LuClock,
  LuFileText,
  LuFilter,
  LuPackage,
  LuSearch,
  LuSettings,
  LuShieldAlert,
  LuShoppingCart,
  LuTrash2,
  LuTruck,
  LuUserRound,
  LuWallet,
  LuX,
} from 'react-icons/lu';

type NotificationType =
  | 'Requisition'
  | 'Approval'
  | 'Budget'
  | 'Purchase Order'
  | 'Delivery'
  | 'Supplier'
  | 'System';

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
    message:
      'A science laboratory equipment requisition requires your review and approval.',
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
    message:
      'The Finance team has completed the budget validation for an IT equipment request.',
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
    message:
      'A purchase order for office supplies is ready for the procurement team to review.',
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
    message:
      'A supplier quotation is available for the open request for quotation.',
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
    message:
      'A requisition has been returned. Review the comments and make the required changes.',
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
    message:
      'Please confirm the quantities and condition of the goods delivered to the campus.',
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
    message:
      'Review your account security and ensure your access permissions are up to date.',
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
      return 'text-purple-400 bg-purple-500/10';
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
      return 'text-indigo-400 bg-indigo-500/10';
  }
}

export function NotificationsPage() {
  const [notifications, setNotifications] =
    useState<NotificationItem[]>(initialNotifications);

  const [activeFilter, setActiveFilter] = useState<FilterType>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedNotification, setSelectedNotification] =
    useState<NotificationItem | null>(null);
  const [showUnreadOnly, setShowUnreadOnly] = useState(false);

  const unreadCount = notifications.filter((item) => !item.read).length;
  const readCount = notifications.filter((item) => item.read).length;
  const importantCount = notifications.filter(
    (item) => item.important,
  ).length;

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

      return (
        matchesSearch &&
        matchesFilter &&
        (!showUnreadOnly || !item.read)
      );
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
      current.map((item) =>
        item.id === id ? { ...item, read: true } : item,
      ),
    );

    setSelectedNotification((current) =>
      current?.id === id ? { ...current, read: true } : current,
    );
  };

  const markAllAsRead = () => {
    setNotifications((current) =>
      current.map((item) => ({ ...item, read: true })),
    );

    setSelectedNotification((current) =>
      current ? { ...current, read: true } : null,
    );
  };

  const toggleImportant = (id: number) => {
    setNotifications((current) =>
      current.map((item) =>
        item.id === id
          ? { ...item, important: !item.important }
          : item,
      ),
    );

    setSelectedNotification((current) => {
      if (!current || current.id !== id) return current;

      return { ...current, important: !current.important };
    });
  };

  const deleteNotification = (id: number) => {
    setNotifications((current) =>
      current.filter((item) => item.id !== id),
    );

    setSelectedNotification((current) =>
      current?.id === id ? null : current,
    );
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

  return (
    <main className="min-h-screen w-full min-w-0 overflow-y-auto bg-[#171B2B] px-4 py-5 text-slate-100 sm:px-6 lg:px-7">
      <div className="mx-auto w-full max-w-7xl space-y-6">
        {/* Page heading */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            {/* <div className="mb-2 flex items-center gap-2 text-sm text-slate-400">
              <LuBell size={16} />
              <span>Workspace</span>
              <LuChevronRight size={14} />
              <span className="text-slate-200">Notifications</span>
            </div> */}
{/* 
            <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Notifications
            </h1> */}

            <p className="mt-2 text-sm text-slate-400">
              Stay updated on requisitions, approvals, budgets, and deliveries.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowUnreadOnly((current) => !current)}
              className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-medium transition ${
                showUnreadOnly
                  ? 'border-violet-400 bg-violet-500/15 text-violet-300'
                  : 'border-[#343B52] bg-[#20263A] text-slate-300 hover:bg-[#282E43]'
              }`}
            >
              <LuFilter size={16} />
              {showUnreadOnly ? 'Showing unread' : 'Unread only'}
            </button>

            <button
              type="button"
              onClick={markAllAsRead}
              disabled={unreadCount === 0}
              className="inline-flex items-center gap-2 rounded-lg bg-[#8980FF] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#786EF0] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <LuCheckCheck size={16} />
              Mark all as read
            </button>
          </div>
        </div>

        {/* Summary cards */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SummaryCard
            label="Total notifications"
            value={notifications.length}
            description="All received notifications"
            icon={LuBell}
            iconClass="bg-violet-500/10 text-violet-400"
          />

          <SummaryCard
            label="Unread"
            value={unreadCount}
            description="Require your attention"
            icon={LuClock}
            iconClass="bg-amber-500/10 text-amber-400"
          />

          <SummaryCard
            label="Read"
            value={readCount}
            description="Already reviewed"
            icon={LuCheck}
            iconClass="bg-emerald-500/10 text-emerald-400"
          />

          <SummaryCard
            label="Important"
            value={importantCount}
            description="Flagged for follow-up"
            icon={LuShieldAlert}
            iconClass="bg-rose-500/10 text-rose-400"
          />
        </section>

        {/* Notification content */}
        <section className="overflow-hidden rounded-2xl border border-[#343B52] bg-[#20263A]">
          {/* Search */}
          <div className="border-b border-[#343B52] p-4 sm:p-5">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <h2 className="text-lg font-semibold text-white">
                  All notifications
                </h2>
                <p className="mt-1 text-sm text-slate-400">
                  {filteredNotifications.length} notification
                  {filteredNotifications.length === 1 ? '' : 's'} displayed
                </p>
              </div>

              <div className="relative w-full lg:max-w-md">
                <LuSearch
                  size={18}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500"
                />

                <input
                  type="search"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="Search notifications..."
                  aria-label="Search notifications"
                  className="w-full rounded-lg border border-[#3A4159] bg-[#171B2B] py-3 pl-11 pr-4 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-[#8980FF] focus:ring-2 focus:ring-[#8980FF]/20"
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
                      activeFilter === filter
                        ? 'bg-[#8980FF] text-white'
                        : 'bg-[#282E43] text-slate-400 hover:bg-[#343B52] hover:text-white'
                    }`}
                  >
                    {filter}
                    <span
                      className={`rounded-md px-1.5 py-0.5 text-xs ${
                        activeFilter === filter
                          ? 'bg-white/15 text-white'
                          : 'bg-[#171B2B] text-slate-400'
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
                  <div className="sticky top-0 z-10 border-b border-[#343B52] bg-[#252B40] px-5 py-3">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      {group}
                    </h3>
                  </div>

                  <div className="divide-y divide-[#343B52]">
                    {items.map((item) => {
                      const Icon = getNotificationIcon(item.type);

                      return (
                        <article
                          key={item.id}
                          className={`group flex gap-3 px-4 py-5 transition hover:bg-[#282E43] sm:gap-4 sm:px-5 ${
                            !item.read ? 'bg-[#8980FF]/[0.035]' : ''
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => openNotification(item)}
                            aria-label={`Open ${item.title}`}
                            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                              getTypeColor(item.type)
                            }`}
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
                                    ? 'font-medium text-slate-300'
                                    : 'font-semibold text-white'
                                }`}
                              >
                                {item.title}
                              </h4>

                              {!item.read && (
                                <span className="h-2 w-2 rounded-full bg-[#8980FF]" />
                              )}

                              {item.important && (
                                <span className="rounded-md bg-rose-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-rose-400">
                                  Important
                                </span>
                              )}
                            </div>

                            <p className="mt-1.5 line-clamp-2 text-sm leading-6 text-slate-400">
                              {item.message}
                            </p>

                            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-slate-500">
                              <span className="inline-flex items-center gap-1.5">
                                <LuClock size={13} />
                                {item.time}
                              </span>

                              <span className="rounded-md bg-[#171B2B] px-2 py-1 text-slate-400">
                                {item.type}
                              </span>

                              <span>{item.reference}</span>
                            </div>
                          </button>

                          {/* Actions */}
                          <div className="flex shrink-0 flex-col items-center gap-2 sm:flex-row sm:items-start">
                            <button
                              type="button"
                              title={
                                item.important
                                  ? 'Remove important flag'
                                  : 'Mark as important'
                              }
                              aria-label={
                                item.important
                                  ? 'Remove important flag'
                                  : 'Mark as important'
                              }
                              onClick={() => toggleImportant(item.id)}
                              className={`rounded-lg p-2 transition hover:bg-[#343B52] ${
                                item.important
                                  ? 'text-amber-400'
                                  : 'text-slate-500 hover:text-amber-400'
                              }`}
                            >
                              <LuShieldAlert size={17} />
                            </button>

                            <button
                              type="button"
                              title={
                                item.read ? 'Already read' : 'Mark as read'
                              }
                              aria-label={`Mark ${item.title} as read`}
                              disabled={item.read}
                              onClick={() => markAsRead(item.id)}
                              className="rounded-lg p-2 text-slate-500 transition hover:bg-[#343B52] hover:text-emerald-400 disabled:cursor-default disabled:opacity-30"
                            >
                              <LuCheck size={17} />
                            </button>

                            <button
                              type="button"
                              title="Delete notification"
                              aria-label={`Delete ${item.title}`}
                              onClick={() => deleteNotification(item.id)}
                              className="rounded-lg p-2 text-slate-500 transition hover:bg-rose-500/10 hover:text-rose-400"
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
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#282E43] text-slate-400">
                  <LuBell size={26} />
                </div>

                <h3 className="mt-4 text-base font-semibold text-white">
                  No notifications found
                </h3>

                <p className="mt-2 max-w-sm text-sm leading-6 text-slate-400">
                  There are no notifications matching your search or selected
                  filter.
                </p>

                <button
                  type="button"
                  onClick={clearSearchAndFilters}
                  className="mt-5 rounded-lg bg-[#8980FF] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#786EF0]"
                >
                  Clear filters
                </button>
              </div>
            )}
          </div>

          {/* Bottom bar */}
          <div className="flex flex-col gap-3 border-t border-[#343B52] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-slate-500">
              Showing {filteredNotifications.length} of {notifications.length}{' '}
              notifications
            </p>

            <button
              type="button"
              onClick={clearSearchAndFilters}
              className="self-start text-sm font-medium text-[#A8A1FF] transition hover:text-white sm:self-auto"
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
              className="w-full max-w-lg rounded-2xl border border-[#3A4159] bg-[#20263A] shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-[#343B52] px-5 py-4">
                <h2 className="text-base font-semibold text-white">
                  Notification details
                </h2>

                <button
                  type="button"
                  onClick={() => setSelectedNotification(null)}
                  aria-label="Close notification details"
                  className="rounded-lg p-2 text-slate-400 transition hover:bg-[#343B52] hover:text-white"
                >
                  <LuX size={18} />
                </button>
              </div>

              <div className="space-y-5 p-5">
                {(() => {
                  const Icon = getNotificationIcon(
                    selectedNotification.type,
                  );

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
                          className="text-lg font-semibold text-white"
                        >
                          {selectedNotification.title}
                        </h3>

                        <p className="mt-2 text-sm leading-6 text-slate-400">
                          {selectedNotification.message}
                        </p>
                      </div>
                    </div>
                  );
                })()}

                <div className="space-y-3 rounded-xl border border-[#343B52] bg-[#171B2B] p-4">
                  <DetailRow
                    label="Reference"
                    value={selectedNotification.reference}
                  />
                  <DetailRow
                    label="Category"
                    value={selectedNotification.type}
                  />
                  <DetailRow
                    label="Received"
                    value={selectedNotification.time}
                  />
                  <DetailRow
                    label="Status"
                    value={selectedNotification.read ? 'Read' : 'Unread'}
                  />
                  <DetailRow
                    label="Priority"
                    value={
                      selectedNotification.important
                        ? 'Important'
                        : 'Normal'
                    }
                  />
                </div>

                <div className="flex flex-wrap justify-end gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      toggleImportant(selectedNotification.id)
                    }
                    className="rounded-lg border border-[#3A4159] px-4 py-2.5 text-sm font-medium text-slate-300 transition hover:bg-[#282E43]"
                  >
                    {selectedNotification.important
                      ? 'Remove importance'
                      : 'Mark important'}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      deleteNotification(selectedNotification.id)
                    }
                    className="inline-flex items-center gap-2 rounded-lg border border-rose-500/30 px-4 py-2.5 text-sm font-medium text-rose-400 transition hover:bg-rose-500/10"
                  >
                    <LuTrash2 size={16} />
                    Delete
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedNotification(null)}
                    className="rounded-lg bg-[#8980FF] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#786EF0]"
                  >
                    Close
                  </button>
                </div>
              </div>
            </section>
          </div>
        )}
      </div>
    </main>
  );
}

type SummaryCardProps = {
  label: string;
  value: number;
  description: string;
  icon: typeof LuBell;
  iconClass: string;
};

function SummaryCard({
  label,
  value,
  description,
  icon: Icon,
  iconClass,
}: SummaryCardProps) {
  return (
    <article className="rounded-2xl border border-[#343B52] bg-[#20263A] p-5 transition hover:border-[#4A5270]">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-slate-400">{label}</p>
          <p className="mt-3 text-3xl font-bold tracking-tight text-white">
            {value}
          </p>
        </div>

        <div
          className={'flex h-11 w-11 items-center justify-center rounded-xl ' + iconClass}
        >
          <Icon size={21} />
        </div>
      </div>

      <p className="mt-4 text-xs text-slate-500">{description}</p>
    </article>
  );
}

type DetailRowProps = {
  label: string;
  value: string;
};

function DetailRow({ label, value }: DetailRowProps) {
  return (
    <div className="flex items-start justify-between gap-4">
      <span className="text-sm text-slate-500">{label}</span>
      <span className="break-all text-right text-sm font-medium text-slate-200">
        {value}
      </span>
    </div>
  );
}