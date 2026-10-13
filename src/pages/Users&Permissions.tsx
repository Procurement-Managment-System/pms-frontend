import { useMemo, useState } from 'react';
import {
  LuArrowRight as ArrowRight,
  LuBuilding2 as Building2,
  LuCheck as Check,
  LuChevronDown as ChevronDown,
  LuChevronLeft as ChevronLeft,
  LuChevronRight as ChevronRight,
  LuCircleUserRound as CircleUserRound,
  LuDownload as Download,
  LuEye as Eye,
  LuFilter as Filter,
  LuKeyRound as KeyRound,
  LuEllipsis as MoreHorizontal,
  LuPlus as Plus,
  LuSearch as Search,
  LuShieldCheck as ShieldCheck,
  LuUsers as Users,
  LuX as X,
} from 'react-icons/lu';
import UserFormDialog from '../components/users/UserFormDialog';
import type { PMSUser, UserFormData } from '../types/user';
type AccessStatus = 'Active' | 'Pending' | 'Suspended';

interface StaffMember {
  id: number;
  name: string;
  email: string;
  roles: string[];
  scope: string;
  status: AccessStatus;
  initials: string;
  color: string;
  identityProvider: string;
}

const initialStaff: StaffMember[] = [
  // {
  //   id: 1,
  //   name: 'Robert Kato',
  //   email: 'robert.kato@greenhill.sch.ug',
  //   roles: ['Procurement Officer'],
  //   scope: 'Central School',
  //   status: 'Active',
  //   initials: 'RK',
  //   color: 'bg-sky-500/15 text-sky-500',
  //   identityProvider: 'Google Workspace',
  // },
  // {
  //   id: 2,
  //   name: 'Joan Mbabazi',
  //   email: 'joan.mbabazi@greenhill.sch.ug',
  //   roles: ['Finance'],
  //   scope: 'Finance',
  //   status: 'Active',
  //   initials: 'JM',
  //   color: 'bg-violet-500/15 text-violet-500',
  //   identityProvider: 'Google Workspace',
  // },
  // {
  //   id: 3,
  //   name: 'Peter Kizito',
  //   email: 'peter.kizito@greenhill.sch.ug',
  //   roles: ['Department Head', 'Budget Holder'],
  //   scope: 'Central School / Academics',
  //   status: 'Active',
  //   initials: 'PK',
  //   color: 'bg-emerald-500/15 text-emerald-500',
  //   identityProvider: 'Google Workspace',
  // },
  // {
  //   id: 4,
  //   name: 'Agnes Nakato',
  //   email: 'agnes.nakato@greenhill.sch.ug',
  //   roles: [],
  //   scope: 'North Campus',
  //   status: 'Pending',
  //   initials: 'AN',
  //   color: 'bg-amber-500/15 text-amber-500',
  //   identityProvider: 'Google Workspace',
  // },
  // {
  //   id: 5,
  //   name: 'David Nsubuga',
  //   email: 'david.nsubuga@greenhill.sch.ug',
  //   roles: ['Procurement Officer'],
  //   scope: 'Eastern Region',
  //   status: 'Suspended',
  //   initials: 'DN',
  //   color: 'bg-rose-500/15 text-rose-500',
  //   identityProvider: 'Google Workspace',
  // },
  // {
  //   id: 6,
  //   name: 'Sarah Namusoke',
  //   email: 'sarah.namusoke@greenhill.sch.ug',
  //   roles: ['Department Head'],
  //   scope: 'Junior High',
  //   status: 'Active',
  //   initials: 'SN',
  //   color: 'bg-pink-500/15 text-pink-500',
  //   identityProvider: 'Google Workspace',
  // },
  // {
  //   id: 7,
  //   name: 'Michael Okello',
  //   email: 'michael.okello@greenhill.sch.ug',
  //   roles: ['Store Manager'],
  //   scope: 'Main Store',
  //   status: 'Active',
  //   initials: 'MO',
  //   color: 'bg-indigo-500/15 text-indigo-500',
  //   identityProvider: 'Google Workspace',
  // },
  // {
  //   id: 8,
  //   name: 'Grace Atim',
  //   email: 'grace.atim@greenhill.sch.ug',
  //   roles: ['User'],
  //   scope: 'Secondary School',
  //   status: 'Pending',
  //   initials: 'GA',
  //   color: 'bg-cyan-500/15 text-cyan-500',
  //   identityProvider: 'Google Workspace',
  // },
];

const availableRoles = [
  'User',
  'Department Head',
  'Budget Holder',
  'Procurement Officer',
  'Finance',
  'Store Manager',
  'System Administrator',
];

  const roleDescriptions: {
  role: string;
  description: string;
  scope: string;
}[] = [];
  // {
  //   role: 'User',
  //   description: 'Submits and tracks own requests',
  //   scope: 'Own requests',
  // },
  // {
  //   role: 'Department Head',
  //   description: 'Reviews department requests',
  //   scope: 'Assigned department',
  // },
  // {
  //   role: 'Budget Holder',
  //   description: 'Manages budget approvals',
  //   scope: 'Assigned budget scope',
  // },
  // {
  //   role: 'Procurement Officer',
  //   description: 'Manages sourcing and purchase orders',
  //   scope: 'Procurement operations',
  // },
  // {
  //   role: 'Store Manager',
  //   description: 'Receives, inspects and issues goods',
  //   scope: 'Assigned store',
  // },
// ];

const campuses = [
  'All campuses',
  ' Kibuli campus',
  'Buwaate Campus',
  'Junior High',
  'Secondary School',
];

function StatusBadge({ status }: { status: AccessStatus }) {
  const styles: Record<AccessStatus, string> = {
    Active: 'bg-emerald-500/10 text-emerald-500',
    Pending: 'bg-amber-500/10 text-amber-500',
    Suspended: 'bg-rose-500/10 text-rose-500',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${styles[status]}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {status}
    </span>
  );
}

function SectionHeading({
  icon: Icon,
  title,
  description,
}: {
  icon: typeof Users;
  title: string;
  description: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <div className="rounded-xl bg-accent/10 p-2.5 text-accent">
        <Icon size={19} />
      </div>
      <div>
        <h2 className="text-sm font-semibold text-content">{title}</h2>
        <p className="mt-1 text-xs leading-5 text-muted">{description}</p>
      </div>
    </div>
  );
}

export default function UsersPermissionsPage() {
  const [staff, setStaff] = useState<StaffMember[]>(initialStaff);
  const [selectedId, setSelectedId] = useState<number | null>(3);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('All roles');
  const [campusFilter, setCampusFilter] = useState('All campuses');
  const [statusFilter, setStatusFilter] = useState('All statuses');
  const [activeTab, setActiveTab] = useState<'users' | 'roles'>('users');
  const [currentPage, setCurrentPage] = useState(1);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [showManageModal, setShowManageModal] = useState(false);
  const [draftRoles, setDraftRoles] = useState<string[]>([]);
  const [draftScope, setDraftScope] = useState('');
  const [showCreateUserForm, setShowCreateUserForm] = useState(false);
const [editingUser, setEditingUser] = useState<PMSUser | null>(null);
  const [draftStatus, setDraftStatus] = useState<AccessStatus>('Active');
  const [notice, setNotice] = useState('');

  const pageSize = 5;

  const filteredStaff = useMemo(() => {
    const query = search.trim().toLowerCase();

    return staff.filter((member) => {
      const matchesSearch =
        !query ||
        member.name.toLowerCase().includes(query) ||
        member.email.toLowerCase().includes(query);

      const matchesRole =
        roleFilter === 'All roles' ||
        member.roles.includes(roleFilter) ||
        (roleFilter === 'Not assigned' && member.roles.length === 0);

      const matchesCampus =
        campusFilter === 'All campuses' ||
        member.scope.toLowerCase().includes(campusFilter.toLowerCase());

      const matchesStatus =
        statusFilter === 'All statuses' || member.status === statusFilter;

      return matchesSearch && matchesRole && matchesCampus && matchesStatus;
    });
  }, [staff, search, roleFilter, campusFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredStaff.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);

  const visibleStaff = filteredStaff.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize,
  );

  const selectedStaff =
    staff.find((member) => member.id === selectedId) ?? null;

  const activeCount = staff.filter(
    (member) => member.status === 'Active',
  ).length;

  const pendingCount = staff.filter(
    (member) => member.status === 'Pending',
  ).length;

  const suspendedCount = staff.filter(
    (member) => member.status === 'Suspended',
  ).length;

  function resetPage() {
    setCurrentPage(1);
  }

  function openManage(member: StaffMember) {
    setSelectedId(member.id);
    setDraftRoles([...member.roles]);
    setDraftScope(member.scope);
    setDraftStatus(member.status);
    setShowManageModal(true);
  }

  function openAssign() {
    setDraftRoles([]);
    setDraftScope('');
    setDraftStatus('Active');
    setShowAssignModal(true);
  }

  function saveAccess() {
    if (showAssignModal) {
      const nextId = Math.max(0, ...staff.map((member) => member.id)) + 1;

      const newMember: StaffMember = {
        id: nextId,
        name: 'New staff member',
        email: `new.staff${nextId}@greenhill.sch.ug`,
        roles: [...draftRoles],
        scope: draftScope || 'Unassigned',
        status: draftStatus,
        initials: 'NS',
        color: 'bg-violet-500/15 text-violet-500',
        identityProvider: 'Google Workspace',
      };

      setStaff((previous) => [...previous, newMember]);
      setSelectedId(nextId);
      setShowAssignModal(false);
      setActiveTab('users');
      setSearch('');
      setRoleFilter('All roles');
      setCampusFilter('All campuses');
      setStatusFilter('All statuses');
      setCurrentPage(Math.ceil((staff.length + 1) / pageSize));
      setNotice(
        'Demo staff record created. Replace the placeholder identity with the actual staff details.',
      );
      return;
    }

    if (!selectedStaff) return;

    setStaff((previous) =>
      previous.map((member) =>
        member.id === selectedStaff.id
          ? {
              ...member,
              roles: [...draftRoles],
              scope: draftScope || 'Unassigned',
              status: draftStatus,
            }
          : member,
      ),
    );

    setShowManageModal(false);
    setNotice(`Access updated for ${selectedStaff.name} in this demo.`);
  }

  function exportCsv() {
    const rows = [
      ['Name', 'Email', 'Roles', 'Scope', 'Status'],
      ...filteredStaff.map((member) => [
        member.name,
        member.email,
        member.roles.join('; '),
        member.scope,
        member.status,
      ]),
    ];

    const csv = rows
      .map((row) =>
        row
          .map((value) => `"${value.replace(/"/g, '""')}"`)
          .join(','),
      )
      .join('\n');

    const url = URL.createObjectURL(
      new Blob([csv], { type: 'text/csv;charset=utf-8;' }),
    );
    const link = document.createElement('a');
    link.href = url;
    link.download = 'greenhill-staff-access.csv';
    link.click();
    URL.revokeObjectURL(url);
  }

  function toggleRole(role: string) {
    setDraftRoles((previous) =>
      previous.includes(role)
        ? previous.filter((item) => item !== role)
        : [...previous, role],
    );
  }

  return (
    <div className="min-w-0 space-y-6 pb-8">
      {/* Page heading */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <div className="mb-2 flex items-center gap-2 text-xs text-muted">
            <span>Administration</span>
            <ChevronRight size={13} />
            <span className="text-content">Users &amp; Permissions</span>
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-content">
            Users &amp; Permissions
          </h1>

          <p className="mt-2 text-sm text-muted">
            Manage staff roles, scope and effective permissions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={exportCsv}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-line px-3.5 py-2.5 text-sm font-medium text-content transition hover:bg-table"
          >
            <Download size={16} />
            Export
          </button>

          <button
            onClick={openAssign}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-90"
          >
            <Plus size={17} />
            Assign roles
          </button>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-line bg-panel p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted">Total staff</p>
            <Users size={19} className="text-accent" />
          </div>
         <p className="mt-3 text-3xl font-bold text-content">{staff.length}</p>
          <p className="mt-2 text-xs text-muted">
            Staff accounts in the school
          </p>
        </div>

        <div className="rounded-xl border border-line bg-panel p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted">Active access</p>
            <ShieldCheck size={19} className="text-emerald-500" />
          </div>
          <p className="mt-3 text-3xl font-bold text-content">{activeCount}</p>
          <p className="mt-2 text-xs text-muted">
            Active users
          </p>
        </div>

        <div className="rounded-xl border border-line bg-panel p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted">Pending access</p>
            <CircleUserRound size={19} className="text-amber-500" />
          </div>
          <p className="mt-3 text-3xl font-bold text-content">{pendingCount}</p>
          <p className="mt-2 text-xs text-muted">
            Awaiting account or access setup
          </p>
        </div>

        <div className="rounded-xl border border-line bg-panel p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted">Suspended access</p>
            <KeyRound size={19} className="text-rose-500" />
          </div>
          <p className="mt-3 text-3xl font-bold text-content">
            {suspendedCount}
          </p>
          <p className="mt-2 text-xs text-muted">
            Accounts with access suspended
          </p>
        </div>
      </div>

      {/* Create User button — below KPI cards, aligned right */}
      <div className="flex w-full justify-end">
        <button
          type="button"
          onClick={() => {
            setEditingUser(null);
            setShowCreateUserForm(true);
          }}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-90"
        >
          <Plus size={17} />
          Create User
        </button>
      </div>

      {/* Page tabs */}
      <div className="flex gap-6 border-b border-line">
        <button
          onClick={() => setActiveTab('users')}
          className={`-mb-px border-b-2 px-1 pb-3 text-sm font-semibold transition ${
            activeTab === 'users'
              ? 'border-accent text-accent'
              : 'border-transparent text-muted hover:text-content'
          }`}
        >
          Users
        </button>

        <button
          onClick={() => setActiveTab('roles')}
          className={`-mb-px border-b-2 px-1 pb-3 text-sm font-semibold transition ${
            activeTab === 'roles'
              ? 'border-accent text-accent'
              : 'border-transparent text-muted hover:text-content'
          }`}
        >
          Roles &amp; permissions
        </button>
      </div>


      {notice && (
        <div className="flex items-start justify-between gap-3 rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-4 py-3 text-sm text-content">
          <p>{notice}</p>
          <button
            onClick={() => setNotice('')}
            aria-label="Dismiss message"
            className="text-muted hover:text-content"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {activeTab === 'users' ? (
        <>
          {/* Search and filters */}
          <div className="rounded-xl border border-line bg-panel p-4">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-[minmax(220px,1fr)_190px_190px_170px]">
              <label className="relative block">
                <Search
                  size={17}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-muted"
                />
                <input
                  value={search}
                  onChange={(event) => {
                    setSearch(event.target.value);
                    resetPage();
                  }}
                  placeholder="Search staff name or email..."
                  className="w-full rounded-lg border border-line bg-surface py-2.5 pl-9 pr-3 text-sm text-content outline-none placeholder:text-muted focus:border-accent"
                />
              </label>

              <label className="relative block">
                <select
                  value={roleFilter}
                  onChange={(event) => {
                    setRoleFilter(event.target.value);
                    resetPage();
                  }}
                  className="w-full appearance-none rounded-lg border border-line bg-surface px-3 py-2.5 pr-9 text-sm text-content outline-none focus:border-accent"
                >
                  <option>All roles</option>
                  {availableRoles.map((role) => (
                    <option key={role}>{role}</option>
                  ))}
                  <option>Not assigned</option>
                </select>
                <ChevronDown
                  size={15}
                  className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted"
                />
              </label>

              <label className="relative block">
                <select
                  value={campusFilter}
                  onChange={(event) => {
                    setCampusFilter(event.target.value);
                    resetPage();
                  }}
                  className="w-full appearance-none rounded-lg border border-line bg-surface px-3 py-2.5 pr-9 text-sm text-content outline-none focus:border-accent"
                >
                  {campuses.map((campus) => (
                    <option key={campus}>{campus}</option>
                  ))}
                </select>
                <ChevronDown
                  size={15}
                  className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted"
                />
              </label>

              <label className="relative block">
                <select
                  value={statusFilter}
                  onChange={(event) => {
                    setStatusFilter(event.target.value);
                    resetPage();
                  }}
                  className="w-full appearance-none rounded-lg border border-line bg-surface px-3 py-2.5 pr-9 text-sm text-content outline-none focus:border-accent"
                >
                  <option>All statuses</option>
                  <option>Active</option>
                  <option>Pending</option>
                  <option>Suspended</option>
                </select>
                <ChevronDown
                  size={15}
                  className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted"
                />
              </label>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-muted">
                Showing {filteredStaff.length ? (safePage - 1) * pageSize + 1 : 0}
                {'–'}
                {Math.min(safePage * pageSize, filteredStaff.length)} of{' '}
                {filteredStaff.length} matching staff records
              </p>

              <button
                onClick={() => {
                  setSearch('');
                  setRoleFilter('All roles');
                  setCampusFilter('All campuses');
                  setStatusFilter('All statuses');
                  resetPage();
                }}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-accent hover:opacity-80"
              >
                <Filter size={14} />
                Clear filters
              </button>
            </div>
          </div>

          {/* Staff access table */}
          <section className="overflow-hidden rounded-xl border border-line bg-panel">
            <div className="flex flex-col justify-between gap-3 border-b border-line p-5 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-base font-semibold text-content">
                  Staff Access
                </h2>
                <p className="mt-1 text-xs text-muted">
                  Review staff roles, access scopes and account status.
                </p>
              </div>

              <button
                onClick={exportCsv}
                className="inline-flex items-center gap-2 self-start rounded-lg border border-line px-3 py-2 text-xs font-medium text-content hover:bg-table sm:self-auto"
              >
                <Download size={14} />
                Export list
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[850px] text-left">
                <thead className="bg-table/60">
                  <tr className="border-b border-line text-xs font-medium text-muted">
                    <th className="px-5 py-3.5">Staff member</th>
                    <th className="px-4 py-3.5">Role(s)</th>
                    <th className="px-4 py-3.5">Scope</th>
                    <th className="px-4 py-3.5">Access</th>
                    <th className="px-4 py-3.5 text-right">Action</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-line">
                  {visibleStaff.map((member) => (
                    <tr
                      key={member.id}
                      onClick={() => setSelectedId(member.id)}
                      className={`cursor-pointer transition hover:bg-table/50 ${
                        selectedId === member.id ? 'bg-accent/5' : ''
                      }`}
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-bold ${member.color}`}
                          >
                            {member.initials}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-content">
                              {member.name}
                            </p>
                            <p className="mt-1 truncate text-xs text-muted">
                              {member.email}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-4">
                        {member.roles.length ? (
                          <div className="flex max-w-[230px] flex-wrap gap-1.5">
                            {member.roles.map((role) => (
                              <span
                                key={role}
                                className="rounded-md border border-line bg-surface px-2 py-1 text-xs text-content"
                              >
                                {role}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-xs italic text-muted">
                            Not assigned
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-4">
                        <span className="text-sm text-content">
                          {member.scope}
                        </span>
                      </td>

                      <td className="px-4 py-4">
                        <StatusBadge status={member.status} />
                      </td>

                      <td className="px-4 py-4 text-right">
                        <button
                          onClick={(event) => {
                            event.stopPropagation();
                            openManage(member);
                          }}
                          aria-label={`Manage access for ${member.name}`}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-2 text-xs font-medium text-content hover:bg-table"
                        >
                          <MoreHorizontal size={15} />
                          Manage
                        </button>
                      </td>
                    </tr>
                  ))}

                  {visibleStaff.length === 0 && (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-5 py-12 text-center text-sm text-muted"
                      >
                        No staff members match these filters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="flex flex-col justify-between gap-3 border-t border-line px-5 py-4 sm:flex-row sm:items-center">
              <p className="text-xs text-muted">
                Page {safePage} of {totalPages}
              </p>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
                  disabled={safePage === 1}
                  className="inline-flex items-center gap-1 rounded-lg border border-line px-3 py-2 text-xs text-content hover:bg-table disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronLeft size={15} />
                  Previous
                </button>

                <button
                  onClick={() =>
                    setCurrentPage((page) => Math.min(totalPages, page + 1))
                  }
                  disabled={safePage === totalPages}
                  className="inline-flex items-center gap-1 rounded-lg border border-line px-3 py-2 text-xs text-content hover:bg-table disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Next
                  <ChevronRight size={15} />
                </button>
              </div>
            </div>
          </section>

          {/* Selected staff details */}
          {selectedStaff && (
            <section className="rounded-xl border border-line bg-panel p-5">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                <SectionHeading
                  icon={CircleUserRound}
                  title="Selected staff member"
                  description="Inspect this person's identity, roles and access scope."
                />

                <button
                  onClick={() => openManage(selectedStaff)}
                  className="inline-flex items-center justify-center gap-2 self-start rounded-lg border border-line px-3.5 py-2 text-sm font-medium text-content hover:bg-table"
                >
                  <KeyRound size={15} />
                  Manage access
                  <ArrowRight size={15} />
                </button>
              </div>

              <div className="mt-5 grid grid-cols-1 gap-5 border-t border-line pt-5 md:grid-cols-2 xl:grid-cols-4">
                <div>
                  <p className="text-xs text-muted">Staff member</p>
                  <p className="mt-1.5 text-sm font-semibold text-content">
                    {selectedStaff.name}
                  </p>
                  <p className="mt-1 break-all text-xs text-muted">
                    {selectedStaff.email}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-muted">Assigned roles</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {selectedStaff.roles.length ? (
                      selectedStaff.roles.map((role) => (
                        <span
                          key={role}
                          className="rounded-md bg-accent/10 px-2 py-1 text-xs font-medium text-accent"
                        >
                          {role}
                        </span>
                      ))
                    ) : (
                      <span className="text-sm text-muted">Not assigned</span>
                    )}
                  </div>
                </div>

                <div>
                  <p className="text-xs text-muted">Access scope</p>
                  <p className="mt-1.5 text-sm font-medium text-content">
                    {selectedStaff.scope}
                  </p>
                  <div className="mt-2 flex items-center gap-1.5 text-xs text-muted">
                    <Building2 size={14} />
                    Organisational access boundary
                  </div>
                </div>

                <div>
                  <p className="text-xs text-muted">Identity management</p>
                  <p className="mt-1.5 text-sm font-medium text-content">
                    {selectedStaff.identityProvider}
                  </p>
                  <p className="mt-1 text-xs leading-5 text-muted">
                    Identity is managed externally; application roles and scope
                    are managed by the PMS.
                  </p>
                </div>
              </div>
            </section>
          )}
        </>
      ) : (
        /* Role summary tab */
        <section className="overflow-hidden rounded-xl border border-line bg-panel">
          <div className="border-b border-line p-5">
            <SectionHeading
              icon={ShieldCheck}
              title="Role overview"
              description="Review the main role definitions. Detailed permission management belongs to the separate Roles & Permissions page."
            />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[650px] text-left">
              <thead className="bg-table/60">
                <tr className="border-b border-line text-xs text-muted">
                  <th className="px-5 py-3.5">Role</th>
                  <th className="px-4 py-3.5">Responsibility</th>
                  <th className="px-4 py-3.5">Access scope</th>
                  <th className="px-4 py-3.5">Status</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-line">
                {roleDescriptions.map((item) => (
                  <tr key={item.role} className="hover:bg-table/40">
                    <td className="px-5 py-4">
                      <span className="text-sm font-semibold text-content">
                        {item.role}
                      </span>
                    </td>
                    <td className="px-4 py-4 text-sm text-muted">
                      {item.description}
                    </td>
                    <td className="px-4 py-4 text-sm text-content">
                      {item.scope}
                    </td>
                    <td className="px-4 py-4">
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-500">
                        <Check size={14} />
                        Active
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="border-t border-line p-5">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <p className="max-w-xl text-xs leading-5 text-muted">
                Role permissions, multiple-role rules, organisational
                restrictions and prevention of self-approval should be enforced
                by the system, not only displayed in the interface.
              </p>
              <button
                onClick={() =>
                  setNotice(
                    'Open the separate Roles & Permissions page from the Administration sidebar to manage detailed role permissions.',
                  )
                }
                className="inline-flex items-center justify-center gap-2 self-start rounded-lg border border-line px-3.5 py-2 text-sm font-medium text-content hover:bg-table"
              >
                <Eye size={15} />
                View permission guidance
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Assign roles / manage access dialog */}
      {(showAssignModal || showManageModal) && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/60 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setShowAssignModal(false);
              setShowManageModal(false);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="access-dialog-title"
            className="my-auto w-full max-w-lg rounded-2xl border border-line bg-panel p-5 shadow-2xl sm:p-6"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2
                  id="access-dialog-title"
                  className="text-lg font-bold text-content"
                >
                  {showAssignModal ? 'Assign roles' : 'Manage staff access'}
                </h2>
                <p className="mt-1 text-sm text-muted">
                  {showAssignModal
                    ? 'Set up a demo staff access record.'
                    : `Update roles, scope and status for ${selectedStaff?.name ?? 'this staff member'}.`}
                </p>
              </div>

              <button
                onClick={() => {
                  setShowAssignModal(false);
                  setShowManageModal(false);
                }}
                aria-label="Close dialog"
                className="rounded-lg p-2 text-muted hover:bg-table hover:text-content"
              >
                <X size={18} />
              </button>
            </div>

            {showAssignModal && (
              <div className="mt-5 rounded-lg border border-amber-500/20 bg-amber-500/10 p-3 text-xs leading-5 text-content">
                This demonstration creates a placeholder staff record. Connect
                the staff directory before using this action for real accounts.
              </div>
            )}

            <div className="mt-5 space-y-5">
              <div>
                <p className="mb-2 text-sm font-semibold text-content">
                  Assigned roles
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {availableRoles.map((role) => (
                    <label
                      key={role}
                      className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-line px-3 py-2.5 text-sm text-content hover:bg-table"
                    >
                      <input
                        type="checkbox"
                        checked={draftRoles.includes(role)}
                        onChange={() => toggleRole(role)}
                        className="h-4 w-4 accent-violet-500"
                      />
                      <span>{role}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="access-scope"
                  className="mb-2 block text-sm font-semibold text-content"
                >
                  Campus or access scope
                </label>
                <select
                  id="access-scope"
                  value={draftScope}
                  onChange={(event) => setDraftScope(event.target.value)}
                  className="w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-sm text-content outline-none focus:border-accent"
                >
                  <option value="">Select scope</option>
                  {campuses.slice(1).map((campus) => (
                    <option key={campus} value={campus}>
                      {campus}
                    </option>
                  ))}
                  <option value="Central School / Academics">
                    Central School / Academics
                  </option>
                  <option value="Procurement operations">
                    Procurement operations
                  </option>
                  <option value="Assigned budget scope">
                    Assigned budget scope
                  </option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="access-status"
                  className="mb-2 block text-sm font-semibold text-content"
                >
                  Account access status
                </label>
                <select
                  id="access-status"
                  value={draftStatus}
                  onChange={(event) =>
                    setDraftStatus(event.target.value as AccessStatus)
                  }
                  className="w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-sm text-content outline-none focus:border-accent"
                >
                  <option value="Active">Active</option>
                  <option value="Pending">Pending</option>
                  <option value="Suspended">Suspended</option>
                </select>
              </div>
            </div>

            <div className="mt-6 flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:justify-end">
              <button
                onClick={() => {
                  setShowAssignModal(false);
                  setShowManageModal(false);
                }}
                className="rounded-lg border border-line px-4 py-2.5 text-sm font-medium text-content hover:bg-table"
              >
                Cancel
              </button>

              <button
                onClick={saveAccess}
                disabled={showAssignModal && draftRoles.length === 0}
                className="rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {showAssignModal ? 'Create demo record' : 'Save access changes'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create User form */}
      <UserFormDialog
        isOpen={showCreateUserForm}
        user={editingUser}
        onClose={() => {
          setShowCreateUserForm(false);
          setEditingUser(null);
        }}
        onSave={(data: UserFormData) => {
          const nextId =
            Math.max(0, ...staff.map((member) => member.id)) + 1;

          const name = data.name.trim();

          const newMember: StaffMember = {
            id: nextId,
            name,
            email: data.email.trim(),
            roles: [data.role],
            scope: data.organization,
            status: data.status as AccessStatus,
            initials: name
              .split(/\s+/)
              .map((part) => part[0])
              .join('')
              .slice(0, 2)
              .toUpperCase(),
            color: 'bg-violet-500/15 text-violet-500',
            identityProvider: 'Google Workspace',
          };

          setStaff((previous) => [...previous, newMember]);
          setSelectedId(nextId);
          setShowCreateUserForm(false);
          setEditingUser(null);
          setActiveTab('users');
          setSearch('');
          setRoleFilter('All roles');
          setCampusFilter('All campuses');
          setStatusFilter('All statuses');
          setCurrentPage(Math.ceil((staff.length + 1) / pageSize));
          setNotice(`User ${name} created successfully in this demo.`);
        }}
      />
    </div>
  );
}

