
import { useState } from 'react';
<<<<<<< HEAD
import type { ReactNode } from 'react';
import { LuArrowRight, LuBell, LuMenu } from 'react-icons/lu';
=======
import {
  LuBell,
  LuMenu,
  LuX,
  LuClipboardList,
  LuSettings
} from 'react-icons/lu';
>>>>>>> 6d240f08cc035c85223c148bfb9632b49c79fa93
import type { DashboardData, Navigate } from '../../types';

interface HeaderProps {
  data: DashboardData | null;
  navigate: Navigate;
  openSidebar: () => void;
  action?: ReactNode;
}

<<<<<<< HEAD
export function Header({ data, navigate, openSidebar, action }: HeaderProps) {
  const [notifications, setNotifications] = useState(false);
=======
export function Header({
  data,
  workspaceId,
  onWorkspaceChange,
  navigate,
  openSidebar,
}: HeaderProps) {
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  const notificationItems = data?.notifications ?? [];

>>>>>>> 6d240f08cc035c85223c148bfb9632b49c79fa93
  return (
    <header className="topbar sticky top-0 z-20">
      <button
        type="button"
        className="icon-button sm:hidden"
        aria-label="Open navigation"
        onClick={openSidebar}
      >
        <LuMenu size={22} />
      </button>
<<<<<<< HEAD
=======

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

>>>>>>> 6d240f08cc035c85223c148bfb9632b49c79fa93
      <div className="top-actions">
        {action}
        <button
          type="button"
          className="icon-button relative"
          aria-label="Notifications"
          aria-expanded={notificationsOpen}
          onClick={() => setNotificationsOpen((open) => !open)}
        >
          <LuBell size={22} />

          {notificationItems.length > 0 && (
            <span className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-white bg-[#F1BA1B] px-1 text-[10px] font-bold text-[#203468]">
              {notificationItems.length > 99
                ? '99+'
                : notificationItems.length}
            </span>
          )}
        </button>

        <button
          type="button"
          className="profile"
          aria-label="Account settings"
          onClick={() => navigate('Personal settings')}
        >
          {data?.profile.initials || '?'}
        </button>
      </div>

      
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
      <div
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
        aria-live="polite"
      >
        {!data ? (
          <p className="px-5 py-8 text-center text-sm text-slate-500 dark:text-slate-400">
            Notifications are unavailable.
          </p>
        ) : data.notifications.length === 0 ? (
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
          data.notifications.map((item) => (
            <button
              key={item.id}
              type="button"
              className="flex w-full items-start gap-3 border-b border-slate-100 px-4 py-4 text-left transition hover:bg-blue-50 focus-visible:bg-blue-50 focus-visible:outline-none dark:border-slate-700 dark:hover:bg-[#282E43] dark:focus-visible:bg-[#282E43]"
              onClick={() => {
                setNotificationsOpen(false);
                // Connect record-specific navigation once the actual
                // notification destination fields are confirmed.
              }}
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-50 text-[#203468] dark:bg-[#282E43] dark:text-[#2AA4DD]">
                <LuClipboardList size={20} />
              </span>

              <span className="min-w-0 flex-1 break-words pt-1 text-sm leading-5 text-slate-700 dark:text-slate-200">
                {item.message}
              </span>
            </button>
          ))
        )}
      </div>
    </section>
  </>
)}
  </header>
  );
}
