
import { useState } from 'react';
import {
  LuArrowRight,
  LuBell,
  LuCheck,
  LuCheckCheck,
  LuFileText,
  LuMenu,
  LuSettings,
  LuX,
} from 'react-icons/lu';
import type { DashboardData, Navigate } from '../../types';

interface HeaderProps {
  data: DashboardData | null;
  workspaceId: string;
  onWorkspaceChange: (id: string) => void;
  navigate: Navigate;
  openSidebar: () => void;
}

export function Header({
  data,
  workspaceId,
  onWorkspaceChange,
  navigate,
  openSidebar,
}: HeaderProps) {
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [readIds, setReadIds] = useState<string[]>([]);

  const notificationItems = data?.notifications ?? [];

  const unreadCount = notificationItems.filter(
    (item) => !readIds.includes(String(item.id)),
  ).length;

  const markAsRead = (id: string | number) => {
    setReadIds((previous) =>
      previous.includes(String(id))
        ? previous
        : [...previous, String(id)],
    );
  };

  const markAllAsRead = () => {
    setReadIds(notificationItems.map((item) => String(item.id)));
  };

  return (
    <header className="topbar sticky top-0 z-20">
      <button
        className="icon-button sm:hidden"
        aria-label="Open navigation"
        onClick={openSidebar}
      >
        <LuMenu size={22} />
      </button>

      <span>
        {data?.workspaces.find(
          (item) =>
            item.id === (workspaceId || data.currentWorkspaceId),
        )?.name || 'Administration'}{' '}
        / Administration
      </span>

      <select
        aria-label="Choose workspace"
        value={workspaceId || data?.currentWorkspaceId || ''}
        disabled={!data}
        onChange={(event) => onWorkspaceChange(event.target.value)}
      >
        <option value="" disabled>
          Choose workspace
        </option>

        {data?.workspaces.map((item) => (
          <option value={item.id} key={item.id}>
            {item.name}
          </option>
        ))}
      </select>

      <div className="top-actions">
        {/* Notification bell */}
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
            <span
              className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px]
                items-center justify-center rounded-full bg-rose-500 px-1
                text-[10px] font-bold text-white"
            >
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
          {data?.profile.initials || 'JN'}
        </button>
      </div>

     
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
        JN
      </div>

      <div className="min-w-0 flex-1">
        <p
          className={`truncate text-sm font-bold transition-colors duration-300
            text-gray-900 dark:text-white`}
        >
          Jane Namutebi
        </p>

        <p
          className={`mt-1 truncate text-xs transition-colors duration-300
            text-gray-500 dark:text-[#A5A9BA]`}
        >
          jane.namutebi@example.com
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

      {/* Notification dropdown */}
      {notificationsOpen && (
        <div
          className="absolute right-4 top-full z-50 mt-3 flex w-[360px]
            max-w-[calc(100vw-24px)] flex-col overflow-hidden rounded-2xl
            border border-slate-200 bg-white text-slate-800 shadow-xl
            dark:border-[#353C55] dark:bg-[#20263A] dark:text-slate-100"
        >
          {/* Heading */}
          <div className="flex items-center justify-between px-5 py-4">
            <div>
              <h3 className="text-base font-bold">Notifications</h3>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {unreadCount} unread notification
                {unreadCount === 1 ? '' : 's'}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                title="Personal Settings"
                aria-label="Personal Settings"
                onClick={() => {
                  setNotificationsOpen(false);
                  navigate('Personal settings');
                }}
                className="rounded-lg p-2 text-slate-500 transition
                  hover:bg-slate-100 hover:text-violet-600
                  dark:text-slate-300 dark:hover:bg-[#2B324A]
                  dark:hover:text-violet-300"
              >
                <LuSettings size={18} />
              </button>

              <button
                type="button"
                title="Close notifications"
                aria-label="Close notifications"
                onClick={() => setNotificationsOpen(false)}
                className="rounded-lg p-2 text-slate-500
                  hover:bg-slate-100 dark:text-slate-300
                  dark:hover:bg-[#2B324A]"
              >
                <LuX size={18} />
              </button>
            </div>
          </div>

          <div className="border-t border-slate-200 dark:border-[#353C55]" />

          {/* View All Notifications at the top */}
          <button
            type="button"
            onClick={() => {
              setNotificationsOpen(false);
              navigate('Notifications');
            }}
            className="flex w-full items-center justify-between px-5 py-3
              text-left text-sm font-semibold text-violet-600 transition
              hover:bg-violet-50 dark:text-[#A69CFF]
              dark:hover:bg-[#282E43]"
          >
            <span>View All Notifications</span>
            <LuArrowRight size={17} />
          </button>

          <div className="border-t border-slate-200 dark:border-[#353C55]" />

          {/* Scrollable notification list */}
          <div className="max-h-80 overflow-y-auto overscroll-contain">
            {!data ? (
              <p className="px-5 py-8 text-center text-sm text-slate-500
                dark:text-slate-400">
                Notifications are unavailable.
              </p>
            ) : notificationItems.length === 0 ? (
              <div className="px-5 py-10 text-center">
                <LuBell
                  size={28}
                  className="mx-auto mb-3 text-slate-400"
                />
                <p className="text-sm font-semibold">
                  No notifications yet
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  New updates will appear here.
                </p>
              </div>
            ) : (
              notificationItems.map((item) => {
                const isRead = readIds.includes(String(item.id));

                return (
                  <div
                    key={item.id}
                    className={`border-b border-slate-100 dark:border-[#353C55]
                      ${
                        isRead
                          ? ''
                          : 'bg-violet-50/70 dark:bg-[#282E43]'
                      }`}
                  >
                    <div className="flex items-start gap-3 px-4 py-4">
                      <div
                        className="flex h-10 w-10 shrink-0 items-center
                          justify-center rounded-xl bg-slate-100
                          text-slate-600 dark:bg-[#353C55]
                          dark:text-slate-200"
                      >
                        <LuFileText size={19} />
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="break-words text-sm font-semibold leading-5">
                          {item.message}
                        </p>
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          {isRead ? 'Read' : 'Unread'}
                        </p>
                      </div>

                      <div className="flex shrink-0 flex-col items-center gap-2">
                        {!isRead && (
                          <span className="mt-1 h-2 w-2 rounded-full bg-violet-500" />
                        )}

                        <button
                          type="button"
                          title="Mark as read"
                          aria-label={`Mark notification as read: ${item.message}`}
                          disabled={isRead}
                          onClick={() => markAsRead(item.id)}
                          className="rounded-md p-1 text-slate-400
                            hover:bg-slate-200 hover:text-violet-600
                            disabled:cursor-default disabled:opacity-40
                            dark:hover:bg-[#353C55]
                            dark:hover:text-violet-300"
                        >
                          <LuCheck size={16} />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Mark all as read */}
          {notificationItems.length > 0 && unreadCount > 0 && (
            <button
              type="button"
              onClick={markAllAsRead}
              className="flex items-center justify-center gap-2 border-t
                border-slate-200 px-4 py-3 text-sm font-semibold
                text-slate-600 transition hover:bg-slate-50
                dark:border-[#353C55] dark:text-slate-300
                dark:hover:bg-[#282E43]"
            >
              <LuCheckCheck size={17} />
              Mark all as read
            </button>
          )}
        </div>
      )}
    </header>
  );
}
