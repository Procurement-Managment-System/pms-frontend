import { useState } from 'react';
import { Search, Shield, ArrowRight } from 'lucide-react';
import type { DashboardData, Navigate } from '../types';
// import { UserList } from '../components/users/UserList';
import { ActivityTable } from '../components/activity/ActivityTable';

interface ModulePageProps {
  page: string;
  data: DashboardData;
  dark: boolean;
  navigate: Navigate;
  toggleTheme: () => void;
  openAssignRole: () => void;
}

export function ModulePage({
  page,
  data,
  dark,
  navigate,
  toggleTheme,
  openAssignRole,
}: ModulePageProps) {
  const [query, setQuery] = useState('');
  return (
    <section className="card detail-card">
      
      {page === 'Users & permissions' ? (
        <>
          <div className="search-box">
            <Search size={17} />
            <input
              placeholder="Search users or roles…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          <div className="mt-5 space-y-3">
            {data.users
              .filter((user) => {
                const search = query.trim().toLowerCase();

                return (
                  user.name.toLowerCase().includes(search) ||
                  user.email.toLowerCase().includes(search) ||
                  user.role.toLowerCase().includes(search)
                );
              })
              .map((user) => (
                <div
                  key={user.id}
                  className="detail-row flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <p className="font-medium">{user.name}</p>
                    <p className="text-sm text-slate-400">{user.email}</p>
                  </div>

                  <span>{user.role}</span>
                </div>
              ))}

            {data.users.length === 0 && (
              <p className="text-sm text-slate-400">No users available.</p>
            )}
          </div>

          <h2 className="mt-8">Configured roles</h2>

          {data.roles.map((role) => (
            <div className="detail-row" key={role.id}>
              <Shield size={18} aria-hidden="true" />
              <span>{role.name}</span>
              <button className="text-button" onClick={openAssignRole}>
                Assign role <ArrowRight size={13} aria-hidden="true" />
              </button>
            </div>
          ))}
        </>
      ) : page === 'Support & activity' ? (

        <>
          <h2 className="mb-5">Recent system activity</h2>
          <ActivityTable records={data.activity.records} />
        </>
      ) : page === 'Personal settings' ? (
        <>
          <h2>Appearance</h2>
          <p>Choose how your administration workspace looks.</p>
          <button className="primary-button" onClick={() => toggleTheme()}>
            Switch to {dark ? 'light' : 'dark'} mode
          </button>
        </>
      ) : page === 'Log out' ? (
        <>
          <h2>You are using a local preview</h2>
          <p>Connect your authentication service to enable account sessions.</p>
          <button className="primary-button" onClick={() => navigate('Dashboard')}>
            Return to dashboard
          </button>
        </>
      ) : (
        <>
          <h2>{page}</h2>
          <p>
            {page === 'Notifications'
              ? data.notifications.length
                ? data.notifications.map((item) => item.message).join(' ')
                : 'No notifications.'
              : 'This module is ready for your school’s data. Connect the backend to manage records here.'}
          </p>
          <button className="text-button" onClick={() => navigate('Dashboard')}>
            Return to dashboard <ArrowRight size={13} />
          </button>
        </>
      )}
    </section>
  );
}
