export type UserStatus = 'Active' | 'Pending' | 'Suspended';

export interface UserRecord {
  id: number;
  name: string;
  email: string;
  role: string;
  organization: string;
  lastActive: string;
  status: UserStatus;
}

export interface UserFilters {
  search: string;
  activeTab: string;
  roleFilter: string;
  statusFilter: string;
  organizationFilter: string;
}

export interface NewUserDetails {
  name: string;
  email: string;
  role: string;
  organization: string;
}

export function filterUsers(users: UserRecord[], filters: UserFilters) {
  const query = filters.search.trim().toLowerCase();

  return users.filter((user) => {
    const matchesSearch =
      !query ||
      user.name.toLowerCase().includes(query) ||
      user.email.toLowerCase().includes(query);

    const matchesTab =
      filters.activeTab === "All Users" ||
      (filters.activeTab === "Active Users" && user.status === "Active") ||
      (filters.activeTab === "Pending" && user.status === "Pending") ||
      (filters.activeTab === "Suspended" && user.status === "Suspended");

    return (
      matchesSearch &&
      matchesTab &&
      (filters.roleFilter === "All Roles" ||
        user.role === filters.roleFilter) &&
      (filters.statusFilter === "All Statuses" ||
        user.status === filters.statusFilter) &&
      (filters.organizationFilter === "All Organizations" ||
        user.organization === filters.organizationFilter)
    );
  });
}

export function paginateUsers<T>(items: T[], page: number, pageSize: number) {
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const startIndex = (currentPage - 1) * pageSize;

  return {
    currentPage,
    startIndex,
    totalPages,
    items: items.slice(startIndex, startIndex + pageSize),
  };
}

export function createInvitedUser(users: UserRecord[], details: NewUserDetails) {
  const email = details.email.trim();
  const emailExists = users.some(
    (user) => user.email.toLowerCase() === email.toLowerCase(),
  );

  if (emailExists) {
    return { user: null, error: "A user with this email already exists." };
  }

  const user: UserRecord = {
    id: Math.max(0, ...users.map((item) => item.id)) + 1,
    name: details.name.trim(),
    email,
    role: details.role,
    organization: details.organization,
    lastActive: "Invitation sent",
    status: "Pending",
  };

  return { user, error: "" };
}

export function changeUserStatus(
  users: UserRecord[],
  id: number,
  status: UserStatus,
) {
  return users.map((user) => (user.id === id ? { ...user, status } : user));
}

export function buildUsersCsv(users: UserRecord[]) {
  const headers = [
    "Name",
    "Email",
    "Role",
    "Organization",
    "Last Active",
    "Status",
  ];
  const rows = users.map((user) => [
    user.name,
    user.email,
    user.role,
    user.organization,
    user.lastActive,
    user.status,
  ]);
  const csvCell = (value: string) => `"${value.replace(/"/g, '""')}"`;

  return [headers, ...rows]
    .map((row) => row.map(csvCell).join(","))
    .join("\r\n");
}
