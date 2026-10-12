import { useMemo, useState } from 'react';
import {
  Activity,
  ArrowDownToLine,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Clock3,
  Plus,
  Search,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';

import { UserList } from '../components/users/UserList';
import { UserFormDialog } from '../components/users/UserFormDialog';
import { demoUsers } from '../data/demoUsers';

import type { PMSUser, UserFormData } from '../types/user';

type UserTab = 'All Users' | 'Active Users' | 'Pending' | 'Suspended';

const PAGE_SIZE = 5;

const tabs: UserTab[] = [
  'All Users',
  'Active Users',
  'Pending',
  'Suspended',
];

const statColors = {
  purple: '#6B51F2',
  green: '#52C876',
  amber: '#E2A93C',
  pink: '#E76578',
};

function SummaryCard({
  title,
  value,
  note,
  color,
  icon,
}: {
  title: string;
  value: number;
  note: string;
  color: string;
  icon: React.ReactNode;
}) {
  return (
    <article
      className="rounded-2xl p-5 text-white shadow-sm"
      style={{ backgroundColor: color }}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-white/85">{title}</p>
          <p className="mt-3 text-3xl font-semibold tracking-tight">{value}</p>
        </div>

        <div className="rounded-xl bg-white/15 p-2.5">{icon}</div>
      </div>

      <p className="mt-4 text-xs text-white/85">{note}</p>
    </article>
  );
}

export function UsersAccessPage() {
  const [users, setUsers] = useState<PMSUser[]>(demoUsers);
  const [activeTab, setActiveTab] = useState<UserTab>('All Users');
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('All roles');
  const [organizationFilter, setOrganizationFilter] =
    useState('All organizations');
  const [statusFilter, setStatusFilter] = useState('All statuses');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<PMSUser | null>(null);
  const [notice, setNotice] = useState('');

  const activeCount = users.filter((user) => user.status === 'Active').length;
  const pendingCount = users.filter((user) => user.status === 'Pending').length;
  const suspendedCount = users.filter(
    (user) => user.status === 'Suspended',
  ).length;

  // This demo metric is a placeholder until account and audit data are
  // connected to the backend.
  const accessIssues = suspendedCount;

  const filteredUsers = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    return users.filter((user) => {
      const matchesSearch =
        !normalizedSearch ||
        user.name.toLowerCase().includes(normalizedSearch) ||
        user.email.toLowerCase().includes(normalizedSearch);

      const matchesTab =
        activeTab === 'All Users' ||
        (activeTab === 'Active Users' && user.status === 'Active') ||
        user.status === activeTab;

      const matchesRole =
        roleFilter === 'All roles' || user.role === roleFilter;

      const matchesOrganization =
        organizationFilter === 'All organizations' ||
        user.organization === organizationFilter;

      const matchesStatus =
        statusFilter === 'All statuses' || user.status === statusFilter;

      return (
        matchesSearch &&
        matchesTab &&
        matchesRole &&
        matchesOrganization &&
        matchesStatus
      );
    });
  }, [
    users,
    search,
    activeTab,
    roleFilter,
    organizationFilter,
    statusFilter,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredUsers.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * PAGE_SIZE;
  const visibleUsers = filteredUsers.slice(
    startIndex,
    startIndex + PAGE_SIZE,
  );

  const selectedOnPage = visibleUsers.filter((user) =>
    selectedIds.includes(user.id),
  );

  const updateFilters = (callback: () => void) => {
    callback();
    setCurrentPage(1);
  };

  const toggleUser = (id: string) => {
    setSelectedIds((current) =>
      current.includes(id)
        ? current.filter((selectedId) => selectedId !== id)
        : [...current, id],
    );
  };

  const toggleAllOnPage = () => {
    const allSelected =
      visibleUsers.length > 0 &&
      visibleUsers.every((user) => selectedIds.includes(user.id));

    setSelectedIds((current) =>
      allSelected
        ? current.filter(
            (id) => !visibleUsers.some((user) => user.id === id),
          )
        : [
            ...new Set([
              ...current,
              ...visibleUsers.map((user) => user.id),
            ]),
          ],
    );
  };

  const openCreateDialog = () => {
    setEditingUser(null);
    setDialogOpen(true);
  };

  const openEditDialog = (user: PMSUser) => {
    setEditingUser(user);
    setDialogOpen(true);
  };

  const saveUser = (data: UserFormData) => {
    if (editingUser) {
      setUsers((current) =>
        current.map((user) =>
          user.id === editingUser.id ? { ...user, ...data } : user,
        ),
      );
      setNotice('User details updated.');
    } else {
      const newUser: PMSUser = {
        id: `USR-${Date.now()}`,
        ...data,
        lastActive: 'Never',
      };

      setUsers((current) => [newUser, ...current]);
      setNotice('User added to the current demo list.');
    }

    setDialogOpen(false);
    setEditingUser(null);
    setCurrentPage(1);
  };

  const toggleUserStatus = (user: PMSUser) => {
    const nextStatus =
      user.status === 'Suspended' ? 'Active' : 'Suspended';

    setUsers((current) =>
      current.map((item) =>
        item.id === user.id ? { ...item, status: nextStatus } : item,
      ),
    );

    setNotice(
      `${user.name} is now ${nextStatus.toLowerCase()} in the demo list.`,
    );
  };

  const exportUsers = () => {
    const csvValue = (value: string) =>
      `"${value.replace(/"/g, '""')}"`;

    const headers = [
      'User ID',
      'Name',
      'Email',
      'Role',
      'Organization',
      'Last Active',
      'Status',
    ];

    const rows = filteredUsers.map((user) => [
      user.id,
      user.name,
      user.email,
      user.role,
      user.organization,
      user.lastActive,
      user.status,
    ]);

    const csv = [headers, ...rows]
      .map((row) => row.map(csvValue).join(','))
      .join('\r\n');

    const blob = new Blob(['\uFEFF', csv], {
      type: 'text/csv;charset=utf-8;',
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href = url;
    link.download = 'greenhill-users.csv';
    link.click();

    URL.revokeObjectURL(url);
    setNotice('User list exported to CSV.');
  };

  const clearFilters = () => {
    setSearch('');
    setRoleFilter('All roles');
    setOrganizationFilter('All organizations');
    setStatusFilter('All statuses');
    setActiveTab('All Users');
    setCurrentPage(1);
  };

  const selectClass =
    'h-10 min-w-0 rounded-lg border border-slate-700 bg-[#20263A] px-3 text-sm text-slate-300 outline-none focus:border-violet-500';

  return (
    <div className="min-h-full space-y-6 bg-[#171B2B] p-4 text-white sm:p-6 lg:p-8">
      {/* Page heading */}
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="mb-2 flex items-center gap-2 text-xs text-slate-400">
            <span>Administration</span>
            <span>/</span>
            <span className="text-violet-300">Users &amp; Access</span>
          </div>

          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Users &amp; Access
          </h1>

          <p className="mt-2 text-sm text-slate-400">
            Manage PMS users and their access for optimal control.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={exportUsers}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-600 px-4 py-2.5 text-sm font-medium text-slate-200 transition hover:bg-slate-700"
          >
            <ArrowDownToLine size={17} />
            Export
          </button>

          <button
            type="button"
            onClick={openCreateDialog}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-violet-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-violet-500"
          >
            <Plus size={17} />
            Create User
          </button>
        </div>
      </header>

      {/* KPI cards */}
      <section
        aria-label="User statistics"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <SummaryCard
          title="Total Users"
          value={users.length}
          note="All registered users"
          color={statColors.purple}
          icon={<Users size={21} />}
        />

        <SummaryCard
          title="Active Users"
          value={activeCount}
          note="Accounts currently active"
          color={statColors.green}
          icon={<Activity size={21} />}
        />

        <SummaryCard
          title="Pending Invites"
          value={pendingCount}
          note="Awaiting account activation"
          color={statColors.amber}
          icon={<Clock3 size={21} />}
        />

        <SummaryCard
          title="Access Issues"
          value={accessIssues}
          note="Suspended accounts in demo data"
          color={statColors.pink}
          icon={<CircleAlert size={21} />}
        />
      </section>

      {/* User management */}
      <section className="overflow-hidden rounded-2xl border border-slate-700/80 bg-[#20263A]">
        <div className="border-b border-slate-700 px-4 pt-4 sm:px-6 sm:pt-5">
          <div className="flex flex-wrap items-center gap-5">
            {tabs.map((tab) => {
              const count =
                tab === 'All Users'
                  ? users.length
                  : tab === 'Active Users'
                    ? activeCount
                    : tab === 'Pending'
                      ? pendingCount
                      : suspendedCount;

              return (
                <button
                  type="button"
                  key={tab}
                  onClick={() => {
                    setActiveTab(tab);
                    setCurrentPage(1);
                  }}
                  className={`border-b-2 pb-4 text-sm transition ${
                    activeTab === tab
                      ? 'border-violet-500 font-medium text-violet-300'
                      : 'border-transparent text-slate-400 hover:text-white'
                  }`}
                >
                  {tab}
                  <span
                    className={`ml-2 rounded-md px-1.5 py-0.5 text-xs ${
                      activeTab === tab
                        ? 'bg-violet-500/15 text-violet-300'
                        : 'bg-slate-700 text-slate-400'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Search and filters */}
        <div className="flex flex-col gap-3 border-b border-slate-700 p-4 sm:p-5">
          <div className="flex flex-col gap-3 xl:flex-row">
            <div className="relative min-w-0 flex-1">
              <Search
                size={17}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
              />

              <input
                value={search}
                onChange={(event) =>
                  updateFilters(() => setSearch(event.target.value))
                }
                placeholder="Search name or email..."
                aria-label="Search users"
                className="h-10 w-full rounded-lg border border-slate-700 bg-[#171B2B] pl-10 pr-3 text-sm text-white outline-none placeholder:text-slate-500 focus:border-violet-500"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 xl:w-auto">
              <select
                aria-label="Filter by role"
                value={roleFilter}
                onChange={(event) =>
                  updateFilters(() => setRoleFilter(event.target.value))
                }
                className={selectClass}
              >
                <option>All roles</option>
                {[...new Set(users.map((user) => user.role))].sort().map(
                  (role) => (
                    <option key={role}>{role}</option>
                  ),
                )}
              </select>

              <select
                aria-label="Filter by organization"
                value={organizationFilter}
                onChange={(event) =>
                  updateFilters(() =>
                    setOrganizationFilter(event.target.value),
                  )
                }
                className={selectClass}
              >
                <option>All organizations</option>
                {[
                  ...new Set(users.map((user) => user.organization)),
                ].sort().map((organization) => (
                  <option key={organization}>{organization}</option>
                ))}
              </select>

              <select
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(event) =>
                  updateFilters(() => setStatusFilter(event.target.value))
                }
                className={selectClass}
              >
                <option>All statuses</option>
                <option>Active</option>
                <option>Pending</option>
                <option>Suspended</option>
              </select>
            </div>
          </div>

          {(search ||
            roleFilter !== 'All roles' ||
            organizationFilter !== 'All organizations' ||
            statusFilter !== 'All statuses' ||
            activeTab !== 'All Users') && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-slate-400">
                {filteredUsers.length} matching user
                {filteredUsers.length === 1 ? '' : 's'}
              </p>

              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center gap-1 text-xs text-violet-300 hover:text-violet-200"
              >
                <X size={13} />
                Clear filters
              </button>
            </div>
          )}
        </div>

        {/* Bulk selection feedback */}
        {selectedOnPage.length > 0 && (
          <div className="flex items-center gap-2 border-b border-slate-700 bg-violet-500/10 px-5 py-3 text-sm text-violet-200">
            <ShieldCheck size={16} />
            {selectedIds.length} user
            {selectedIds.length === 1 ? '' : 's'} selected
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="ml-auto text-xs underline"
            >
              Clear selection
            </button>
          </div>
        )}

        <UserList
          users={visibleUsers}
          selectedIds={selectedIds}
          onToggleUser={toggleUser}
          onToggleAll={toggleAllOnPage}
          onEdit={openEditDialog}
          onToggleStatus={toggleUserStatus}
        />

        {/* Pagination */}
        <footer className="flex flex-col items-center justify-between gap-4 border-t border-slate-700 px-4 py-4 sm:flex-row sm:px-6">
          <p className="text-xs text-slate-400">
            {filteredUsers.length === 0
              ? 'Showing 0 users'
              : `Showing ${startIndex + 1}–${Math.min(
                  startIndex + PAGE_SIZE,
                  filteredUsers.length,
                )} of ${filteredUsers.length} users`}
          </p>

          <div className="flex items-center gap-3">
            <span className="text-xs text-slate-400">
              Page {safePage} of {totalPages}
            </span>

            <button
              type="button"
              aria-label="Previous page"
              disabled={safePage <= 1}
              onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
              className="rounded-lg border border-slate-700 p-2 text-slate-300 hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft size={17} />
            </button>

            <button
              type="button"
              aria-label="Next page"
              disabled={safePage >= totalPages}
              onClick={() =>
                setCurrentPage((page) => Math.min(totalPages, page + 1))
              }
              className="rounded-lg border border-slate-700 p-2 text-slate-300 hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronRight size={17} />
            </button>
          </div>
        </footer>
      </section>

      {notice && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-slate-700 bg-[#20263A] px-4 py-3 text-sm text-slate-200"
        >
          <span>{notice}</span>
          <button
            type="button"
            aria-label="Dismiss message"
            onClick={() => setNotice('')}
            className="text-slate-400 hover:text-white"
          >
            <X size={16} />
          </button>
        </div>
      )}

      <UserFormDialog
        isOpen={dialogOpen}
        user={editingUser}
        onClose={() => {
          setDialogOpen(false);
          setEditingUser(null);
        }}
        onSave={saveUser}
      />
    </div>
  );
}

export default UsersAccessPage;
