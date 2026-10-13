
import { useMemo, useState } from "react";
import {
  Search,
  Download,
  UserPlus,
  Users,
  UserCheck,
  Mail,
  ShieldAlert,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
  X,
  Building2,
  Clock3,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";

type UserStatus = "Active" | "Pending" | "Suspended";

interface UserRecord {
  id: number;
  name: string;
  email: string;
  role: string;
  organization: string;
  lastActive: string;
  status: UserStatus;
}

const initialUsers: UserRecord[] = [
  {
    id: 1,
    name: "Sarah Namusoke",
    email: "sarah.namusoke@greenhill.ac.ug",
    role: "System Administrator",
    organization: "GreenHill Head Office",
    lastActive: "2 minutes ago",
    status: "Active",
  },
  {
    id: 2,
    name: "David Okello",
    email: "david.okello@greenhill.ac.ug",
    role: "Procurement Officer",
    organization: "GreenHill Secondary",
    lastActive: "18 minutes ago",
    status: "Active",
  },
  {
    id: 3,
    name: "Grace Akello",
    email: "grace.akello@greenhill.ac.ug",
    role: "Finance Officer",
    organization: "GreenHill Primary",
    lastActive: "1 hour ago",
    status: "Active",
  },
  {
    id: 4,
    name: "Peter Mugisha",
    email: "peter.mugisha@greenhill.ac.ug",
    role: "Budget Holder",
    organization: "GreenHill Junior High",
    lastActive: "Yesterday",
    status: "Active",
  },
  {
    id: 5,
    name: "Esther Nakato",
    email: "esther.nakato@example.com",
    role: "Store Manager",
    organization: "GreenHill Secondary",
    lastActive: "Invitation sent",
    status: "Pending",
  },
  {
    id: 6,
    name: "Brian Ssekandi",
    email: "brian.ssekandi@greenhill.ac.ug",
    role: "Requester",
    organization: "GreenHill Primary",
    lastActive: "5 days ago",
    status: "Suspended",
  },
  {
    id: 7,
    name: "Martha Nansubuga",
    email: "martha.nansubuga@greenhill.ac.ug",
    role: "Evaluation Committee",
    organization: "GreenHill Head Office",
    lastActive: "3 hours ago",
    status: "Active",
  },
  {
    id: 8,
    name: "John Kato",
    email: "john.kato@example.com",
    role: "Requester",
    organization: "GreenHill Junior High",
    lastActive: "Invitation sent",
    status: "Pending",
  },
];

const roles = [
  "System Administrator",
  "Procurement Officer",
  "Finance Officer",
  "Budget Holder",
  "Store Manager",
  "Requester",
  "Evaluation Committee",
];

const organizations = [
  "GreenHill Head Office",
  "GreenHill Primary",
  "GreenHill Junior High",
  "GreenHill Secondary",
];

const statusStyles: Record<UserStatus, string> = {
  Active: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
  Pending: "bg-amber-500/10 text-amber-400 border-amber-500/20",
  Suspended: "bg-rose-500/10 text-rose-400 border-rose-500/20",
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
      className="min-w-0 rounded-xl p-5 text-white shadow-lg transition-transform hover:-translate-y-0.5"
      style={{ backgroundColor: color }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="text-sm font-medium text-white/90">{title}</div>
        <span className="rounded-lg bg-white/15 p-2">
          {icon}
        </span>
      </div>
      <div className="mt-4 text-3xl font-bold tracking-tight">
        {value}
      </div>
      <p className="mt-2 text-xs text-white/80">{note}</p>
    </article>
  );
}

export function UsersAccessPage() {
  const [users, setUsers] = useState<UserRecord[]>(initialUsers);
  const [activeTab, setActiveTab] = useState("All Users");
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("All Roles");
  const [statusFilter, setStatusFilter] = useState("All Statuses");
  const [organizationFilter, setOrganizationFilter] =
    useState("All Organizations");
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [page, setPage] = useState(1);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [menuUserId, setMenuUserId] = useState<number | null>(null);
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newRole, setNewRole] = useState(roles[5]);
  const [newOrganization, setNewOrganization] = useState(organizations[0]);
  const [formError, setFormError] = useState("");

  const pageSize = 5;

  const counts = useMemo(() => {
    return {
      total: users.length,
      active: users.filter((u) => u.status === "Active").length,
      pending: users.filter((u) => u.status === "Pending").length,
      issues: users.filter((u) => u.status === "Suspended").length,
    };
  }, [users]);

  const filteredUsers = useMemo(() => {
    const query = search.trim().toLowerCase();

    return users.filter((user) => {
      const matchesSearch =
        !query ||
        user.name.toLowerCase().includes(query) ||
        user.email.toLowerCase().includes(query);

      const matchesTab =
        activeTab === "All Users" ||
        (activeTab === "Active Users" && user.status === "Active") ||
        (activeTab === "Pending" && user.status === "Pending") ||
        (activeTab === "Suspended" && user.status === "Suspended");

      const matchesRole =
        roleFilter === "All Roles" || user.role === roleFilter;

      const matchesStatus =
        statusFilter === "All Statuses" ||
        user.status === statusFilter;

      const matchesOrganization =
        organizationFilter === "All Organizations" ||
        user.organization === organizationFilter;

      return (
        matchesSearch &&
        matchesTab &&
        matchesRole &&
        matchesStatus &&
        matchesOrganization
      );
    });
  }, [
    users,
    search,
    activeTab,
    roleFilter,
    statusFilter,
    organizationFilter,
  ]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredUsers.length / pageSize)
  );

  const currentPage = Math.min(page, totalPages);
  const startIndex = (currentPage - 1) * pageSize;
  const pageUsers = filteredUsers.slice(
    startIndex,
    startIndex + pageSize
  );

  const allPageSelected =
    pageUsers.length > 0 &&
    pageUsers.every((user) => selectedIds.includes(user.id));

  function updateFilters() {
    setPage(1);
  }

  function toggleUser(id: number) {
    setSelectedIds((current) =>
      current.includes(id)
        ? current.filter((selectedId) => selectedId !== id)
        : [...current, id]
    );
  }

  function togglePageSelection() {
    if (allPageSelected) {
      setSelectedIds((current) =>
        current.filter(
          (id) => !pageUsers.some((user) => user.id === id)
        )
      );
    } else {
      setSelectedIds((current) =>
        Array.from(
          new Set([...current, ...pageUsers.map((user) => user.id)])
        )
      );
    }
  }

  function exportUsers() {
    const headers = [
      "Name",
      "Email",
      "Role",
      "Organization",
      "Last Active",
      "Status",
    ];

    const rows = filteredUsers.map((user) => [
      user.name,
      user.email,
      user.role,
      user.organization,
      user.lastActive,
      user.status,
    ]);

    const csvCell = (value: string) =>
      `"${value.replace(/"/g, '""')}"`;

    const csv = [headers, ...rows]
      .map((row) => row.map(csvCell).join(","))
      .join("\r\n");

    const blob = new Blob(["\uFEFF" + csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "greenhill-users.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  function createUser(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");

    const emailExists = users.some(
      (user) => user.email.toLowerCase() === newEmail.trim().toLowerCase()
    );

    if (emailExists) {
      setFormError("A user with this email already exists.");
      return;
    }

    const user: UserRecord = {
      id: Math.max(0, ...users.map((item) => item.id)) + 1,
      name: newName.trim(),
      email: newEmail.trim(),
      role: newRole,
      organization: newOrganization,
      lastActive: "Invitation sent",
      status: "Pending",
    };

    setUsers((current) => [user, ...current]);
    setActiveTab("All Users");
    setSearch("");
    setRoleFilter("All Roles");
    setStatusFilter("All Statuses");
    setOrganizationFilter("All Organizations");
    setPage(1);
    setSelectedIds([]);
    setShowCreateForm(false);
    setNewName("");
    setNewEmail("");
  }

  function changeUserStatus(id: number, status: UserStatus) {
    setUsers((current) =>
      current.map((user) =>
        user.id === id ? { ...user, status } : user
      )
    );
    setMenuUserId(null);
  }

  const tabs = ["All Users", "Active Users", "Pending", "Suspended"];

  return (
    <main className="min-h-screen bg-[#171B2B] p-4 text-slate-100 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-[1600px] space-y-6">
        {/* Page heading */}
        <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="mb-2 flex items-center gap-2 text-xs text-slate-400">
              <span>Administration</span>
              <span>/</span>
              <span className="text-violet-400">Users &amp; Access</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Users &amp; Access
            </h1>
            <p className="mt-2 text-sm text-slate-400">
              Manage PMS users and their access for optimal control.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              onClick={exportUsers}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#363D54] bg-[#20263A] px-4 py-2.5 text-sm font-medium text-slate-200 transition hover:bg-[#2A3149]"
            >
              <Download size={17} />
              Export
            </button>
            <button
              onClick={() => setShowCreateForm(true)}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-violet-500"
            >
              <UserPlus size={17} />
              Create User
            </button>
          </div>
        </header>

        {/* KPI cards — exact requested colors */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SummaryCard
            title="Total Users"
            value={248 + (users.length - initialUsers.length)}
            note="Registered system users"
            color="#6B51F2"
            icon={<Users size={20} />}
          />
          <SummaryCard
            title="Active Users"
            value={239 + users.filter((u) => u.status === "Active").length - 6}
            note="Accounts currently active"
            color="#52C876"
            icon={<UserCheck size={20} />}
          />
          <SummaryCard
            title="Pending Invites"
            value={counts.pending}
            note="Awaiting invitation acceptance"
            color="#E2A93C"
            icon={<Mail size={20} />}
          />
          <SummaryCard
            title="Access Issues"
            value={counts.issues}
            note="Accounts needing attention"
            color="#E76578"
            icon={<ShieldAlert size={20} />}
          />
        </section>

        {/* Table panel */}
        <section className="overflow-hidden rounded-xl border border-[#2D344A] bg-[#20263A]">
          {/* Tabs */}
          <div className="flex gap-1 overflow-x-auto border-b border-[#343B51] px-4 pt-3 sm:px-6">
            {tabs.map((tab) => {
              const active = activeTab === tab;

              return (
                <button
                  key={tab}
                  onClick={() => {
                    setActiveTab(tab);
                    updateFilters();
                  }}
                  className={`whitespace-nowrap border-b-2 px-3 py-3 text-sm font-medium transition ${
                    active
                      ? "border-violet-500 text-violet-300"
                      : "border-transparent text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {tab}
                  {active && (
                    <span className="ml-2 rounded-full bg-violet-500/15 px-2 py-0.5 text-xs text-violet-300">
                      {filteredUsers.length}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Search and filters */}
          <div className="grid grid-cols-1 gap-3 border-b border-[#343B51] p-4 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-[minmax(200px,1.5fr)_repeat(3,minmax(150px,1fr))]">
            <div className="relative">
              <Search
                size={17}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
              />
              <input
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  updateFilters();
                }}
                placeholder="Search name or email..."
                aria-label="Search users"
                className="w-full rounded-lg border border-[#363D54] bg-[#171B2B] py-2.5 pl-9 pr-3 text-sm outline-none placeholder:text-slate-500 focus:border-violet-500"
              />
            </div>

            <select
              aria-label="Filter by role"
              value={roleFilter}
              onChange={(event) => {
                setRoleFilter(event.target.value);
                updateFilters();
              }}
              className="min-w-0 rounded-lg border border-[#363D54] bg-[#171B2B] px-3 py-2.5 text-sm text-slate-300 outline-none focus:border-violet-500"
            >
              <option>All Roles</option>
              {roles.map((role) => (
                <option key={role}>{role}</option>
              ))}
            </select>

            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value);
                updateFilters();
              }}
              className="min-w-0 rounded-lg border border-[#363D54] bg-[#171B2B] px-3 py-2.5 text-sm text-slate-300 outline-none focus:border-violet-500"
            >
              <option>All Statuses</option>
              <option>Active</option>
              <option>Pending</option>
              <option>Suspended</option>
            </select>

            <select
              aria-label="Filter by organization"
              value={organizationFilter}
              onChange={(event) => {
                setOrganizationFilter(event.target.value);
                updateFilters();
              }}
              className="min-w-0 rounded-lg border border-[#363D54] bg-[#171B2B] px-3 py-2.5 text-sm text-slate-300 outline-none focus:border-violet-500"
            >
              <option>All Organizations</option>
              {organizations.map((organization) => (
                <option key={organization}>{organization}</option>
              ))}
            </select>
          </div>

          {/* Table */}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1000px] text-left">
              <thead className="bg-[#252C41] text-xs uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="w-12 px-5 py-4">
                    <input
                      type="checkbox"
                      aria-label="Select all users on this page"
                      checked={allPageSelected}
                      onChange={togglePageSelection}
                      className="accent-violet-500"
                    />
                  </th>
                  <th className="px-4 py-4 font-semibold">User</th>
                  <th className="px-4 py-4 font-semibold">Role</th>
                  <th className="px-4 py-4 font-semibold">Organization</th>
                  <th className="px-4 py-4 font-semibold">Last Active</th>
                  <th className="px-4 py-4 font-semibold">Status</th>
                  <th className="px-4 py-4 font-semibold">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-[#30374D]">
                {pageUsers.map((user) => (
                  <tr
                    key={user.id}
                    className="transition hover:bg-[#272E44]"
                  >
                    <td className="px-5 py-4">
                      <input
                        type="checkbox"
                        aria-label={`Select ${user.name}`}
                        checked={selectedIds.includes(user.id)}
                        onChange={() => toggleUser(user.id)}
                        className="accent-violet-500"
                      />
                    </td>

                    <td className="px-4 py-4">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-violet-500/15 text-sm font-bold text-violet-300">
                          {user.name
                            .split(" ")
                            .map((part) => part[0])
                            .slice(0, 2)
                            .join("")
                            .toUpperCase()}
                        </div>
                        <div>
                          <p className="whitespace-nowrap text-sm font-semibold text-slate-100">
                            {user.name}
                          </p>
                          <p className="mt-1 text-xs text-slate-400">
                            {user.email}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-4">
                      <span className="whitespace-nowrap text-sm text-slate-300">
                        {user.role}
                      </span>
                    </td>

                    <td className="px-4 py-4">
                      <span className="inline-flex items-center gap-2 whitespace-nowrap text-sm text-slate-300">
                        <Building2 size={15} className="text-slate-500" />
                        {user.organization}
                      </span>
                    </td>

                    <td className="px-4 py-4">
                      <span className="inline-flex items-center gap-2 whitespace-nowrap text-sm text-slate-400">
                        <Clock3 size={14} />
                        {user.lastActive}
                      </span>
                    </td>

                    <td className="px-4 py-4">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${statusStyles[user.status]}`}
                      >
                        {user.status === "Active" ? (
                          <CheckCircle2 size={13} />
                        ) : (
                          <AlertCircle size={13} />
                        )}
                        {user.status}
                      </span>
                    </td>

                    <td className="relative px-4 py-4">
                      <button
                        aria-label={`Manage ${user.name}`}
                        onClick={() =>
                          setMenuUserId(
                            menuUserId === user.id ? null : user.id
                          )
                        }
                        className="rounded-lg p-2 text-slate-400 hover:bg-[#363D54] hover:text-white"
                      >
                        <MoreHorizontal size={19} />
                      </button>

                      {menuUserId === user.id && (
                        <div className="absolute right-8 top-12 z-20 w-44 rounded-lg border border-[#414962] bg-[#171B2B] p-1 shadow-xl">
                          <p className="px-3 py-2 text-xs text-slate-500">
                            Change account status
                          </p>
                          {(["Active", "Pending", "Suspended"] as UserStatus[]).map(
                            (status) => (
                              <button
                                key={status}
                                onClick={() =>
                                  changeUserStatus(user.id, status)
                                }
                                className="block w-full rounded-md px-3 py-2 text-left text-sm text-slate-300 hover:bg-[#30374D]"
                              >
                                Mark {status}
                              </button>
                            )
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}

                {pageUsers.length === 0 && (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-6 py-12 text-center text-sm text-slate-400"
                    >
                      No users match your search or filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <footer className="flex flex-col gap-4 border-t border-[#343B51] px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <p className="text-sm text-slate-400">
              Showing{" "}
              <span className="font-medium text-slate-200">
                {filteredUsers.length === 0 ? 0 : startIndex + 1}–
                {Math.min(startIndex + pageSize, filteredUsers.length)}
              </span>{" "}
              of{" "}
              <span className="font-medium text-slate-200">
                {filteredUsers.length}
              </span>{" "}
              users
              {selectedIds.length > 0 && (
                <span className="ml-2 text-violet-300">
                  · {selectedIds.length} selected
                </span>
              )}
            </p>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                aria-label="Previous page"
                className="rounded-lg border border-[#363D54] p-2 text-slate-300 hover:bg-[#30374D] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft size={17} />
              </button>

              {Array.from({ length: totalPages }, (_, index) => index + 1).map(
                (pageNumber) => (
                  <button
                    key={pageNumber}
                    onClick={() => setPage(pageNumber)}
                    aria-label={`Page ${pageNumber}`}
                    aria-current={
                      currentPage === pageNumber ? "page" : undefined
                    }
                    className={`h-9 min-w-9 rounded-lg px-3 text-sm font-medium ${
                      currentPage === pageNumber
                        ? "bg-violet-600 text-white"
                        : "text-slate-400 hover:bg-[#30374D] hover:text-white"
                    }`}
                  >
                    {pageNumber}
                  </button>
                )
              )}

              <button
                onClick={() =>
                  setPage((p) => Math.min(totalPages, p + 1))
                }
                disabled={currentPage === totalPages}
                aria-label="Next page"
                className="rounded-lg border border-[#363D54] p-2 text-slate-300 hover:bg-[#30374D] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronRight size={17} />
              </button>
            </div>
          </footer>
        </section>
      </div>

      {/* Create user modal */}
      {showCreateForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/70 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-user-title"
            className="my-auto w-full max-w-lg rounded-2xl border border-[#363D54] bg-[#20263A] p-6 shadow-2xl"
          >
            <div className="mb-6 flex items-start justify-between gap-4">
              <div>
                <h2
                  id="create-user-title"
                  className="text-xl font-bold text-white"
                >
                  Create User
                </h2>
                <p className="mt-1 text-sm text-slate-400">
                  Add a user and assign their initial access.
                </p>
              </div>
              <button
                onClick={() => {
                  setShowCreateForm(false);
                  setFormError("");
                }}
                aria-label="Close create user form"
                className="rounded-lg p-2 text-slate-400 hover:bg-[#363D54] hover:text-white"
              >
                <X size={19} />
              </button>
            </div>

            <form onSubmit={createUser} className="space-y-4">
              <div>
                <label
                  htmlFor="user-name"
                  className="mb-2 block text-sm text-slate-300"
                >
                  Full name
                </label>
                <input
                  id="user-name"
                  required
                  value={newName}
                  onChange={(event) => setNewName(event.target.value)}
                  placeholder="Enter full name"
                  className="w-full rounded-lg border border-[#363D54] bg-[#171B2B] px-3 py-2.5 text-sm text-white outline-none focus:border-violet-500"
                />
              </div>

              <div>
                <label
                  htmlFor="user-email"
                  className="mb-2 block text-sm text-slate-300"
                >
                  Email address
                </label>
                <input
                  id="user-email"
                  required
                  type="email"
                  value={newEmail}
                  onChange={(event) => setNewEmail(event.target.value)}
                  placeholder="name@greenhill.ac.ug"
                  className="w-full rounded-lg border border-[#363D54] bg-[#171B2B] px-3 py-2.5 text-sm text-white outline-none focus:border-violet-500"
                />
              </div>

              <div>
                <label
                  htmlFor="user-role"
                  className="mb-2 block text-sm text-slate-300"
                >
                  System role
                </label>
                <select
                  id="user-role"
                  value={newRole}
                  onChange={(event) => setNewRole(event.target.value)}
                  className="w-full rounded-lg border border-[#363D54] bg-[#171B2B] px-3 py-2.5 text-sm text-white outline-none focus:border-violet-500"
                >
                  {roles.map((role) => (
                    <option key={role}>{role}</option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="user-organization"
                  className="mb-2 block text-sm text-slate-300"
                >
                  Organization
                </label>
                <select
                  id="user-organization"
                  value={newOrganization}
                  onChange={(event) =>
                    setNewOrganization(event.target.value)
                  }
                  className="w-full rounded-lg border border-[#363D54] bg-[#171B2B] px-3 py-2.5 text-sm text-white outline-none focus:border-violet-500"
                >
                  {organizations.map((organization) => (
                    <option key={organization}>{organization}</option>
                  ))}
                </select>
              </div>

              {formError && (
                <p role="alert" className="text-sm text-rose-400">
                  {formError}
                </p>
              )}

              <div className="flex justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setShowCreateForm(false)}
                  className="rounded-lg border border-[#363D54] px-4 py-2.5 text-sm text-slate-300 hover:bg-[#30374D]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-500"
                >
                  Create User
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}

export default UsersAccessPage;
