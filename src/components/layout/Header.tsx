import { useEffect, useState, type ReactNode } from 'react';
import {
  LuBell,
  LuArrowRight,
  LuMenu,
  LuX,
  LuClipboardList,
  LuSettings,
  LuTruck,
} from 'react-icons/lu';
import type { DashboardData, Navigate } from '../../types';
import { getProfileDisplayName, getProfileInitials, readUserProfile, subscribeToUserProfile } from '../../services/profileStore.ts';
import { useApiCollection } from '../../hooks/useApiCollection.ts';
import {
  notificationIsApprovalRequest,
  notificationIsDelivery,
  notificationRelatedRequisitionId,
  notifyNotificationsChanged,
  notificationsApi,
  type NotificationRecord,
} from '../../api/activity/notifications.ts';

interface HeaderProps {
  data: DashboardData | null;
  navigate: Navigate;
  openSidebar: () => void;
  onOpenRequest: (id: number) => void;
  onOpenApprovalRequest: (id: number) => void;
  onOpenDelivery: (id: number) => void;
  action?: ReactNode;
}

export function Header({
  data,
  navigate,
  openSidebar,
  onOpenRequest,
  onOpenApprovalRequest,
  onOpenDelivery,
  action,
}: HeaderProps) {
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notificationActionError, setNotificationActionError] = useState('');
  const [savedProfile, setSavedProfile] = useState(readUserProfile);
  useEffect(() => subscribeToUserProfile(() => setSavedProfile(readUserProfile())), []);
  const hasSavedProfile = Boolean(savedProfile.fullName || savedProfile.username);
  const profileName = hasSavedProfile ? getProfileDisplayName(savedProfile) : data?.profile.name || 'User';
  const profileInitials = hasSavedProfile ? getProfileInitials(savedProfile) : data?.profile.initials || 'U';
  const notifications = useApiCollection<NotificationRecord>('/api/notifications/');
  const unreadCount = notifications.records.filter((item) => !item.is_read).length;

  async function openNotification(item: NotificationRecord) {
    setNotificationsOpen(false);
    if (!item.is_read) {
      void notificationsApi
        .markRead(item.id)
        .then(() => {
          notifyNotificationsChanged();
          setNotificationActionError('');
        })
        .catch((reason: unknown) => {
          setNotificationActionError(
            reason instanceof Error ? reason.message : 'Could not mark the notification as read.',
          );
        });
    }
    const requisitionId = notificationRelatedRequisitionId(item);
    if (requisitionId !== null && notificationIsDelivery(item)) onOpenDelivery(requisitionId);
    else if (requisitionId !== null && notificationIsApprovalRequest(item)) onOpenApprovalRequest(requisitionId);
    else if (requisitionId !== null) onOpenRequest(requisitionId);
    else navigate('Notifications');
  }

  return (
    <header className="topbar sticky top-0 z-20">
      <button className="icon-button sm:hidden" aria-label="Open navigation" onClick={openSidebar}>
        <LuMenu size={22} />
      </button>

      <div className="top-actions">
        {action}
        <button
          type="button"
          className="icon-button notification-button"
          aria-label="Notifications"
          aria-expanded={notificationsOpen}
          onClick={() => {
            setNotificationsOpen((open) => !open);
            setProfileOpen(false);
          }}
        >
          <LuBell size={22} />

          {unreadCount > 0 && (
            <span className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-white bg-[#F1BA1B] px-1 text-[10px] font-bold text-[#203468]">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </button>

        {/* Profile trigger */}
        <button
          type="button"
          className="profile"
          aria-label="Open user profile"
          aria-expanded={profileOpen}
          onClick={() => {
            setProfileOpen((open) => !open);
            setNotificationsOpen(false);
          }}
        >
          {profileInitials}
        </button>

        {/* Profile dropdown */}
        {profileOpen && (
          <div
            className={`absolute right-4 top-full z-50 mt-3 w-[300px]
      max-w-[calc(100vw-24px)] rounded-xl border p-4
      shadow-2xl transition-colors duration-300
      border-gray-200 bg-white text-gray-900
      dark:border-[#353C55] dark:bg-[#20263A] dark:text-white`}
          >
            {/* Upward pointer */}
            <span
              aria-hidden="true"
              className={`absolute -top-[9px] right-5 h-0 w-0
        border-x-[9px] border-x-transparent
        border-b-[9px] transition-colors duration-300
        border-b-white dark:border-b-[#20263A]`}
            />

            {/* User information */}
            <div className="flex items-center gap-3">
              <div
                className={`flex h-12 w-12 shrink-0 items-center
          justify-center rounded-full text-sm font-bold
          text-white transition-colors duration-300
          bg-[#8980FF] dark:bg-[#625A83]`}
              >
                {profileInitials}
              </div>

              <div className="min-w-0 flex-1">
                <p
                  className={`truncate text-sm font-bold transition-colors duration-300
            text-gray-900 dark:text-white`}
                >
                  {profileName}
                </p>
              </div>

              <button
                type="button"
                aria-label="Close profile"
                onClick={() => setProfileOpen(false)}
                className={`self-start rounded-md p-1 transition-colors duration-300
          text-gray-500 hover:bg-gray-100 hover:text-gray-900
          dark:text-[#A5A9BA] dark:hover:bg-[#353C55]
          dark:hover:text-white`}
              >
                <LuX size={16} />
              </button>
            </div>

            {/* Divider */}
            <div
              className={`my-4 border-t transition-colors duration-300
        border-gray-200 dark:border-[#353C55]`}
            />

            {/* Description */}
            <p
              className={`mb-4 text-xs leading-5 transition-colors duration-300
        text-gray-500 dark:text-[#A5A9BA]`}
            >
              View your full profile in Settings.
            </p>

            {/* View profile action */}
            <button
              type="button"
              onClick={() => {
                setProfileOpen(false);
                navigate('Personal settings');
              }}
              className="flex w-full items-center justify-center gap-2
        rounded-lg bg-[#8980FF] px-4 py-2.5
        text-sm font-semibold text-white
        transition-colors duration-300 hover:bg-[#766BEF]
        focus:outline-none focus:ring-2 focus:ring-[#B3ADFF]"
            >
              View profile
              <LuArrowRight size={16} />
            </button>
          </div>
        )}

        {notificationsOpen && (
          <>
            <button
              type="button"
              aria-label="Close notifications"
              className="fixed inset-0 z-40 cursor-default bg-transparent"
              onClick={() => setNotificationsOpen(false)}
            />

            <section
              aria-label="Notifications"
              className="absolute right-3 top-full z-50 mt-2 flex max-h-[min(560px,75vh)] w-[min(400px,calc(100vw-24px))] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-800 shadow-xl dark:border-slate-700 dark:bg-[#20263A] dark:text-slate-100 sm:right-4"
            >
              {/* Fixed panel header */}
              <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-4 py-4 dark:border-slate-700">
                <h2 className="text-base font-semibold text-[#203468] dark:text-white">
                  Notifications
                </h2>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label="Notification settings"
                    title="Personal settings"
                    className="rounded-full p-2 text-slate-500 transition hover:bg-slate-100 hover:text-[#203468] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2AA4DD] dark:text-slate-300 dark:hover:bg-[#282E43] dark:hover:text-white"
                    onClick={() => {
                      setNotificationsOpen(false);
                      navigate('Personal settings');
                    }}
                  >
                    <LuSettings size={19} />
                  </button>

                  <button
                    type="button"
                    aria-label="Close notifications"
                    className="rounded-full p-2 text-slate-500 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-[#282E43]"
                    onClick={() => setNotificationsOpen(false)}
                  >
                    <LuX size={19} />
                  </button>
                </div>
              </div>

              {/* Only the notification list scrolls */}
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain" aria-live="polite">
                {notificationActionError && (
                  <p
                    role="alert"
                    className="border-b border-rose-200 bg-rose-50 px-4 py-2 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-300"
                  >
                    {notificationActionError}
                  </p>
                )}
                {notifications.loading && !notifications.records.length ? (
                  <p className="px-5 py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                    Loading notifications…
                  </p>
                ) : notifications.error && !notifications.records.length ? (
                  <p className="px-5 py-8 text-center text-sm text-rose-600 dark:text-rose-300">
                    Notifications are unavailable.
                  </p>
                ) : notifications.records.length === 0 ? (
                  <div className="flex flex-col items-center gap-3 px-5 py-10 text-center">
                    <span className="rounded-full bg-blue-50 p-4 text-[#203468] dark:bg-[#282E43] dark:text-[#2AA4DD]">
                      <LuBell size={28} />
                    </span>

                    <p className="text-sm font-semibold text-[#203468] dark:text-white">
                      You're all caught up!
                    </p>

                    <p className="text-sm text-slate-500 dark:text-slate-400">
                      No notifications yet.
                    </p>
                  </div>
                ) : (
                  notifications.records.slice(0, 8).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className={`flex w-full items-start gap-3 border-b border-slate-100 px-4 py-4 text-left transition hover:bg-blue-50 focus-visible:bg-blue-50 focus-visible:outline-none dark:border-slate-700 dark:hover:bg-[#282E43] dark:focus-visible:bg-[#282E43] ${item.is_read ? 'opacity-75' : ''}`}
                      onClick={() => void openNotification(item)}
                    >
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-50 text-[#203468] dark:bg-[#282E43] dark:text-[#2AA4DD]">
                        {notificationRelatedRequisitionId(item) !== null ? (
                          notificationIsDelivery(item) ? (
                            <LuTruck size={20} />
                          ) : (
                            <LuClipboardList size={20} />
                          )
                        ) : (
                          <LuClipboardList size={20} />
                        )}
                      </span>

                      <span className="min-w-0 flex-1 break-words pt-1 text-sm leading-5 text-slate-700 dark:text-slate-200">
                        <strong className="block font-semibold">{item.title}</strong>
                        <span className="mt-1 block">{item.message}</span>
                        <small className="mt-1 block text-xs text-slate-500 dark:text-slate-400">
                          {new Date(item.created_at).toLocaleString()}
                        </small>
                      </span>
                      {!item.is_read && (
                        <span
                          className="mt-2 size-2 shrink-0 rounded-full bg-indigo-500"
                          aria-label="Unread"
                        />
                      )}
                    </button>
                  ))
                )}
              </div>
            </section>
          </>
        )}
      </div>
    </header>
  );
}
