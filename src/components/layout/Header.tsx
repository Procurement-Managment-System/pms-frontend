import { useState } from 'react';
import type { ReactNode } from 'react';
import { LuArrowRight, LuBell, LuMenu } from 'react-icons/lu';
import type { DashboardData, Navigate } from '../../types';

interface HeaderProps {
  data: DashboardData | null;
  navigate: Navigate;
  openSidebar: () => void;
  action?: ReactNode;
}

export function Header({ data, navigate, openSidebar, action }: HeaderProps) {
  const [notifications, setNotifications] = useState(false);
  return (
    <header className="topbar sticky top-0 z-20">
      <button
        className="icon-button sm:hidden"
        aria-label="Open navigation"
        onClick={() => openSidebar()}
      >
        <LuMenu size={22} />
      </button>
      <div className="top-actions">
        {action}
        <button
          className="icon-button notification-button"
          aria-label="Notifications"
          onClick={() => setNotifications(!notifications)}
        >
          <LuBell size={22} />
          {!!data?.notifications.length && <i />}
        </button>
        <button
          className="profile"
          aria-label="Account settings"
          onClick={() => navigate('Personal settings')}
        >
          {data?.profile.initials || '?'}
        </button>
      </div>
      {notifications && (
        <div className="notification-panel">
          <strong>Notifications</strong>
          {!data ? (
            <p>Notifications are unavailable.</p>
          ) : data.notifications.length ? (
            data.notifications.map((item) => <p key={item.id}>{item.message}</p>)
          ) : (
            <p>No notifications.</p>
          )}
          <button
            className="text-button"
            onClick={() => {
              navigate('Notifications');
              setNotifications(false);
            }}
          >
            View notifications <LuArrowRight size={14} />
          </button>
        </div>
      )}
    </header>
  );
}
