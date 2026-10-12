import { useMemo, useState } from 'react';
import {
  ArrowDownToLine,
  ArrowLeft,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Search,
  UserRoundPlus,
  Users,
  UserCheck,
  Clock3,
  ClipboardCheck,
  AlertTriangle,
  X,
  LeafyGreen,
} from 'lucide-react';

type AccessStatus = 'Active' | 'Pending' | 'Suspended';
type UserRole =
  | 'System Admin'
  | 'Procurement Admin'
  | 'Finance Admin'
  | 'Procurement Officer'
  | 'Finance'
  | 'User - Department Head'
  | 'Auditor'
  | 'Supplier'
  | 'Not assigned';

interface AccessUser {
  id: string;
  name: string;
  email: string;
  employeeId?: string;
  role: UserRole;
  campus: string;
  lastActive: string;
  status: AccessStatus;
  review?: boolean;
}

const roleOptions: UserRole[] = [
  'System Admin',
  'Procurement Admin',
  'Finance Admin',
  'Procurement Officer',
  'Finance',
  'User - Department Head',
  'Auditor',
  'Supplier',
  'Not assigned',
];

const campusOptions = [
  'Primary School',
  'Buwaate campus',
  'Kibuli campus',
  'Finance',
  'Head Office',
  'Other',
];

const initialUsers: AccessUser[] = [
  {
    id: 'GH-001',
    name: 'Robert Kato',
    email: 'robert.kato@greenhill.edu',
    employeeId: 'GH-001',
    role: 'Procurement Officer',
    campus: 'Primary School',
    lastActive: 'Today, 09:12',
    status: 'Active',
  },
  {
    id: 'GH-002',
    name: 'Joan Mbabazi',
    email: 'joan.mbabazi@greenhill.edu',
    employeeId: 'GH-002',
    role: 'Finance',
    campus: 'Finance',
    lastActive: 'Today, 08:50',
    status: 'Active',
  },
  {
    id: 'GH-003',
    name: 'David Nsubuga',
    email: 'david.nsubuga@greenhill.edu',
    employeeId: 'GH-003',
    role: 'Procurement Officer',
    campus: 'Kibuli campus',
    lastActive: 'Yesterday, 16:42',
    status: 'Active',
  },
  {
    id: 'GH-004',
    name: 'Agnes Nakato',
    email: 'agnes.nakato@greenhill.edu',
    employeeId: 'GH-004',
    role: 'Not assigned',
    campus: 'Buwaate campus',
    lastActive: 'Never',
    status: 'Pending',
  },
  {
    id: 'GH-005',
    name: 'Peter Kizito',
    email: 'peter.kizito@greenhill.edu',
    employeeId: 'GH-005',
    role: 'User - Department Head',
    campus: 'Primary School',
    lastActive: 'Yesterday, 11:38',
    status: 'Active',
    review: true,
  },
];

const inputClass =
  'mt-2 w-full rounded-lg border border-line bg-surface px-3 py-3 text-sm text-content placeholder:text-subtle focus:outline-2 focus:outline-accent';

export function UsersAccessPage() {
  const [users, setUsers] = useState<AccessUser[]>(initialUsers);
  const [showForm, setShowForm] = useState(false);
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('All roles');
  const [campusFilter, setCampusFilter] = useState('All campuses');
  const [activeTab, setActiveTab] = useState('All users');
  const [reviewOnly, setReviewOnly] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [pageNumber, setPageNumber] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(5);
  const [feedback, setFeedback] = useState('');
  const [feedbackType, setFeedbackType] = useState<'success' | 'error'>('success');

  const activeCount = users.filter((u) => u.status === 'Active').length;
  const pendingCount = users.filter((u) => u.status === 'Pending').length;
  const reviewCount = users.filter((u) => u.review).length;

  const filteredUsers = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    return users.filter((user) => {
      const matchesSearch =
        !normalizedQuery ||
        `${user.name} ${user.email} ${user.employeeId ?? ''}`
          .toLowerCase()
          .includes(normalizedQuery);

      const matchesRole = roleFilter === 'All roles' || user.role === roleFilter;
      const matchesCampus =
        campusFilter === 'All campuses' || user.campus === campusFilter;

      const matchesTab =
        activeTab === 'All users' ||
        (activeTab === 'Active' && user.status === 'Active') ||
        (activeTab === 'Pending' && user.status === 'Pending') ||
        (activeTab === 'Suspended' && user.status === 'Suspended');

      return (
        matchesSearch &&
        matchesRole &&
        matchesCampus &&
        matchesTab &&
        (!reviewOnly || user.review)
      );
    });
  }, [users, query, roleFilter, campusFilter, activeTab, reviewOnly]);

  const pageCount = Math.max(1, Math.ceil(filteredUsers.length / rowsPerPage));
  const currentPage = Math.min(pageNumber, pageCount);
  const visibleUsers = filteredUsers.slice(
    (currentPage - 1) * rowsPerPage,
    currentPage * rowsPerPage,
  );

  const allVisibleSelected =
    visibleUsers.length > 0 &&
    visibleUsers.every((user) => selected.includes(user.id));

  function toggleAllVisible() {
    if (allVisibleSelected) {
      setSelected((current) =>
        current.filter((id) => !visibleUsers.some((user) => user.id === id)),
      );
    } else {
      setSelected((current) => [
        ...new Set([...current, ...visibleUsers.map((user) => user.id)]),
      ]);
    }
  }

  function exportUsers() {
    const headers = [
      'Name',
      'Email',
      'Employee ID',
      'PMS Role',
      'Campus / Unit',
      'Last Active',
      'Access Status',
    ];

    const rows = filteredUsers.map((user) => [
      user.name,
      user.email,
      user.employeeId ?? '',
      user.role,
      user.campus,
      user.lastActive,
      user.status,
    ]);

    const csv = [headers, ...rows]
      .map((row) =>
        row
          .map((value) => `"${String(value).replace(/"/g, '""')}"`)
          .join(','),
      )
      .join('\r\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'greenhill-users-access.csv';
    link.click();
    URL.revokeObjectURL(url);
  }

  function createUser(user: Omit<AccessUser, 'id' | 'lastActive'>) {
    const newUser: AccessUser = {
      ...user,
      id: `DEMO-${Date.now()}`,
      lastActive: 'Never',
    };

    setUsers((current) => [newUser, ...current]);
    setQuery('');
    setRoleFilter('All roles');
    setCampusFilter('All campuses');
    setActiveTab('All users');
    setReviewOnly(false);
    setPageNumber(1);
    setSelected([]);
    setShowForm(false);
    setFeedbackType('success');
    setFeedback(
      `${newUser.name} was added to the demo list. No Google Workspace account was created.`,
    );
  }

  if (showForm) {
    return (
      <CreateUserForm
        onCancel={() => setShowForm(false)}
        onCreate={createUser}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div>
          <h1>Users &amp; Access</h1>
          <p>Manage PMS roles and access for existing GreenHill staff accounts.</p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="secondary-button inline-flex items-center gap-2"
            onClick={exportUsers}
          >
            <ArrowDownToLine size={16} />
            Export
            <ChevronDown size={14} />
          </button>
          <button
            type="button"
            className="primary-button inline-flex items-center gap-2"
            onClick={() => {
              setFeedback('');
              setShowForm(true);
            }}
          >
            <UserRoundPlus size={16} />
            Create user
          </button>
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className={`rounded-lg border p-3 text-sm ${
            feedbackType === 'success'
              ? 'border-success/40 text-success'
              : 'border-rose-400/40 text-rose-400'
          }`}
        >
          {feedback}
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          title="Total users"
          value={users.length}
          note="GreenHill staff linked to PMS"
          icon={<Users size={20} />}
          color="6B51F2"
        />
        <SummaryCard
          title="Active access"
          value={activeCount}
          note="Can access their assigned roles"
          icon={<UserCheck size={20} />}
          color="52C876"
        />
        <SummaryCard
          title="Pending access"
          value={pendingCount}
          note="Awaiting access assignment"
          icon={<Clock3 size={20} />}
          color="E2A93C"
        />
        <SummaryCard
          title="Access reviews"
          value={reviewCount}
          note="Assignments needing review"
          icon={<ClipboardCheck size={20} />}
          color="E76578"
        />
      </div>

      <section className="card">
        <div className="flex flex-wrap gap-2 border-b border-line pb-4">
          {[
            { label: 'All users', count: users.length },
            { label: 'Active', count: activeCount },
            { label: 'Pending', count: pendingCount },
            { label: 'Suspended', count: users.filter((u) => u.status === 'Suspended').length },
          ].map((tab) => (
            <button
              key={tab.label}
              type="button"
              onClick={() => {
                setActiveTab(tab.label);
                setPageNumber(1);
              }}
              className={`rounded-lg px-3 py-2 text-sm transition ${
                activeTab === tab.label
                  ? 'bg-accent text-white'
                  : 'text-muted hover:bg-table'
              }`}
            >
              {tab.label}
              <span className="ml-2 opacity-75">{tab.count}</span>
            </button>
          ))}
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-[minmax(200px,1fr)_180px_180px_auto]">
          <label className="search-box w-full max-w-none">
            <Search size={17} />
            <input
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setPageNumber(1);
              }}
              placeholder="Search name, email or employee ID"
              aria-label="Search users"
            />
            {query && (
              <button type="button" aria-label="Clear search" onClick={() => setQuery('')}>
                <X size={15} />
              </button>
            )}
          </label>

          <select
            className="rounded-lg border border-line bg-surface px-3 py-2.5 text-sm text-content"
            value={roleFilter}
            onChange={(event) => {
              setRoleFilter(event.target.value);
              setPageNumber(1);
            }}
            aria-label="Filter by role"
          >
            <option>All roles</option>
            {roleOptions.map((role) => (
              <option key={role}>{role}</option>
            ))}
          </select>

          <select
            className="rounded-lg border border-line bg-surface px-3 py-2.5 text-sm text-content"
            value={campusFilter}
            onChange={(event) => {
              setCampusFilter(event.target.value);
              setPageNumber(1);
            }}
            aria-label="Filter by campus"
          >
            <option>All campuses</option>
            {campusOptions.map((campus) => (
              <option key={campus}>{campus}</option>
            ))}
          </select>

          <button
            type="button"
            aria-pressed={reviewOnly}
            onClick={() => {
              setReviewOnly((current) => !current);
              setPageNumber(1);
            }}
            className={`rounded-lg border px-3 py-2.5 text-sm ${
              reviewOnly
                ? 'border-accent bg-accent/15 text-content'
                : 'border-line text-muted hover:bg-table'
            }`}
          >
            <span className="inline-flex items-center gap-2">
              <AlertTriangle size={15} />
              Access reviews
            </span>
          </button>
        </div>

        <p className="mt-4 text-xs">
          Accounts come from GreenHill Google Workspace. Roles and PMS access are managed here.
        </p>

        <div className="mt-5 overflow-x-auto">
          <table className="min-w-[950px]">
            <thead>
              <tr>
                <th>
                  <input
                    type="checkbox"
                    aria-label="Select all visible users"
                    checked={allVisibleSelected}
                    onChange={toggleAllVisible}
                  />
                </th>
                <th>User</th>
                <th>PMS role</th>
                <th>Campus / unit</th>
                <th>Last active</th>
                <th>Access status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {visibleUsers.map((user) => (
                <tr key={user.id}>
                  <td>
                    <input
                      type="checkbox"
                      aria-label={`Select ${user.name}`}
                      checked={selected.includes(user.id)}
                      onChange={() =>
                        setSelected((current) =>
                          current.includes(user.id)
                            ? current.filter((id) => id !== user.id)
                            : [...current, user.id],
                        )
                      }
                    />
                  </td>
                  <td>
                    <div className="flex items-center gap-3">
                      <div className="avatar purple">{getInitials(user.name)}</div>
                      <div className="min-w-0">
                        <strong className="block text-content">{user.name}</strong>
                        <span className="block text-[11px] text-subtle">{user.email}</span>
                      </div>
                    </div>
                  </td>
                  <td>
                    <div className="text-content">{user.role}</div>
                    {user.review && (
                      <span className="mt-1 inline-flex items-center gap-1 text-[10px] text-warning">
                        <AlertTriangle size={12} />
                        Access review required
                      </span>
                    )}
                  </td>
                  <td>{user.campus}</td>
                  <td>{user.lastActive}</td>
                  <td>
                    <span className={`badge ${user.status.toLowerCase()}`}>
                      {user.status}
                    </span>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="text-button"
                      onClick={() => {
                        setFeedbackType('error');
                        setFeedback(
                          `User management for ${user.name} is a demo view. Connect the backend before changing access.`,
                        );
                      }}
                    >
                      Manage <span aria-hidden="true">→</span>
                    </button>
                  </td>
                </tr>
              ))}
              {!visibleUsers.length && (
                <tr>
                  <td colSpan={7} className="py-10 text-center">
                    No users match your filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="mt-5 flex flex-col gap-3 border-t border-line pt-4 text-xs text-muted sm:flex-row sm:items-center sm:justify-between">
          <span>
            {filteredUsers.length
              ? `Showing ${(currentPage - 1) * rowsPerPage + 1}–${Math.min(
                  currentPage * rowsPerPage,
                  filteredUsers.length,
                )} of ${filteredUsers.length} users`
              : 'Showing 0 users'}
            {selected.length > 0 && ` · ${selected.length} selected`}
          </span>

          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2">
              Rows per page
              <select
                className="rounded border border-line bg-surface px-2 py-1 text-content"
                value={rowsPerPage}
                onChange={(event) => {
                  setRowsPerPage(Number(event.target.value));
                  setPageNumber(1);
                }}
              >
                <option value={5}>5</option>
                <option value={10}>10</option>
                <option value={20}>20</option>
              </select>
            </label>
            <button
              type="button"
              aria-label="Previous page"
              disabled={currentPage <= 1}
              onClick={() => setPageNumber((current) => Math.max(1, current - 1))}
              className="rounded border border-line p-2 disabled:opacity-30"
            >
              <ChevronLeft size={15} />
            </button>
            <span>
              Page {currentPage} of {pageCount}
            </span>
            <button
              type="button"
              aria-label="Next page"
              disabled={currentPage >= pageCount}
              onClick={() => setPageNumber((current) => Math.min(pageCount, current + 1))}
              className="rounded border border-line p-2 disabled:opacity-30"
            >
              <ChevronRight size={15} />
            </button>
          </div>
        </div>
      </section>

      <p className="text-xs text-subtle">
        Suspending access here affects PMS only. Google Workspace accounts remain centrally managed.
      </p>
    </div>
  );
}


function SummaryCard({
  title,
  value,
  note,
  icon,
  color,
}: {
  title: string;
  value: number;
  note: string;
  icon: React.ReactNode;
  color: string;
}) {
  const colors: Record<string, string> = {
    purple: '#6B51F2',
    LeafyGreen: '#52C876',
    yellow: '#E2A93C',
    pink: '#E76578',
  };

  return (
    <article
      className={`stat ${color === 'yellow' ? 'yellow' : ''} relative`}
      style={{ backgroundColor: colors[color] ?? color }}
    >
      <span className="flex items-center justify-between gap-2 text-white">
        {title}
        <span className="text-white">{icon}</span>
      </span>

      <strong style={{ color: '#FFFFFF' }}>{value}</strong>
      <small style={{ color: '#FFFFFF' }}>{note}</small>
    </article>
  );
}


function getInitials(name: string) {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');
}

function CreateUserForm({
  onCancel,
  onCreate,
}: {
  onCancel: () => void;
  onCreate: (user: Omit<AccessUser, 'id' | 'lastActive'>) => void;
}) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [role, setRole] = useState<UserRole | ''>('');
  const [campus, setCampus] = useState('');
  const [status, setStatus] = useState<AccessStatus>('Pending');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');

    if (!name.trim() || !email.trim() || !role || !campus) {
      setError('Please complete all required fields.');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Enter a valid email address.');
      return;
    }

    if (role === 'System Admin' || role === 'Procurement Admin' || role === 'Finance Admin') {
      setError(
        'Administrative roles require an authorized backend permission check. This demo form cannot grant them.',
      );
      return;
    }

    onCreate({
      name: name.trim(),
      email: email.trim(),
      employeeId: employeeId.trim() || undefined,
      role,
      campus,
      status,
      review: false,
    });

    // Notes are collected by the form but are not persisted in this demo.
    void notes;
  }

  return (
    <section className="mx-auto max-w-3xl space-y-6">
      <button
        type="button"
        onClick={onCancel}
        className="inline-flex items-center gap-2 text-sm text-muted hover:text-content"
      >
        <ArrowLeft size={17} />
        Back to Users &amp; Access
      </button>

      <div>
        <h1>Create User</h1>
        <p>Add a staff record and configure its access within GreenHill PMS.</p>
      </div>

      <form onSubmit={submit} className="card">
        <div className="mb-6 border-b border-line pb-4">
          <h2>User information</h2>
          <p className="mt-1">Fields marked with * are required.</p>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <label className="text-sm">
            Full name <span className="text-rose-400">*</span>
            <input
              className={inputClass}
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Enter full name"
              autoComplete="name"
              required
            />
          </label>

          <label className="text-sm">
            Email address <span className="text-rose-400">*</span>
            <input
              className={inputClass}
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="name@greenhill.edu"
              autoComplete="email"
              required
            />
          </label>

          <label className="text-sm">
            Employee ID <span className="text-subtle">(optional)</span>
            <input
              className={inputClass}
              value={employeeId}
              onChange={(event) => setEmployeeId(event.target.value)}
              placeholder="e.g. GH-006"
            />
          </label>

          <label className="text-sm">
            PMS role <span className="text-rose-400">*</span>
            <select
              className={inputClass}
              value={role}
              onChange={(event) => setRole(event.target.value as UserRole | '')}
              required
            >
              <option value="">Select a role</option>
              {roleOptions.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </label>

          <label className="text-sm">
            Campus / unit <span className="text-rose-400">*</span>
            <select
              className={inputClass}
              value={campus}
              onChange={(event) => setCampus(event.target.value)}
              required
            >
              <option value="">Select campus / unit</option>
              {campusOptions.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </label>

          <label className="text-sm">
            Access status <span className="text-rose-400">*</span>
            <select
              className={inputClass}
              value={status}
              onChange={(event) => setStatus(event.target.value as AccessStatus)}
            >
              <option value="Active">Active</option>
              <option value="Pending">Pending</option>
            </select>
          </label>

          <label className="text-sm md:col-span-2">
            Notes <span className="text-subtle">(optional)</span>
            <textarea
              className={inputClass}
              rows={3}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Add any relevant access notes"
            />
          </label>
        </div>

        <div className="mt-6 rounded-lg border border-line bg-surface p-4">
          <p>
            <strong className="text-content">Google Workspace is separate.</strong>{' '}
            This form only adds PMS record. It does not create or modify a Google Workspace account.
          </p>
        </div>

        {error && (
          <p role="alert" className="mt-4 text-sm text-rose-400">
            {error}
          </p>
        )}

        <div className="modal-actions mt-7 border-t border-line pt-5">
          <button type="button" className="secondary-button" onClick={onCancel}>
            Cancel
          </button>
          <button type="submit" className="primary-button">
            Create user
          </button>
        </div>
      </form>
    </section>
  );
}