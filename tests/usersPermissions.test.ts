import assert from "node:assert/strict";
import test from "node:test";
import {
  buildUsersCsv,
  changeUserStatus,
  createInvitedUser,
  filterUsers,
  paginateUsers,
} from "../src/pages/usersPermissionsUtils.ts";
import type { UserRecord } from "../src/pages/usersPermissionsUtils.ts";

const users: UserRecord[] = [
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
    name: "Esther Nakato",
    email: "esther.nakato@example.com",
    role: "Store Manager",
    organization: "GreenHill Secondary",
    lastActive: "Invitation sent",
    status: "Pending",
  },
  {
    id: 4,
    name: "Brian Ssekandi",
    email: "brian.ssekandi@greenhill.ac.ug",
    role: "Requester",
    organization: "GreenHill Primary",
    lastActive: "5 days ago",
    status: "Suspended",
  },
];

const noFilters = {
  search: "",
  activeTab: "All Users",
  roleFilter: "All Roles",
  statusFilter: "All Statuses",
  organizationFilter: "All Organizations",
};

test("filters users by case-insensitive name or email search and combines filters", () => {
  assert.deepEqual(
    filterUsers(users, { ...noFilters, search: "  SARAH " }),
    [users[0]],
  );
  assert.deepEqual(
    filterUsers(users, { ...noFilters, search: "EXAMPLE.COM" }),
    [users[2]],
  );
  assert.deepEqual(
    filterUsers(users, {
      ...noFilters,
      activeTab: "Active Users",
      roleFilter: "Procurement Officer",
      organizationFilter: "GreenHill Secondary",
    }),
    [users[1]],
  );
});

test("status tabs and status filters return only matching users", () => {
  assert.deepEqual(
    filterUsers(users, { ...noFilters, activeTab: "Pending" }),
    [users[2]],
  );
  assert.deepEqual(
    filterUsers(users, { ...noFilters, statusFilter: "Suspended" }),
    [users[3]],
  );
  assert.deepEqual(
    filterUsers(users, { ...noFilters, search: "not found" }),
    [],
  );
});

test("paginates users and clamps out-of-range pages", () => {
  assert.deepEqual(paginateUsers(users, 1, 2), {
    currentPage: 1,
    startIndex: 0,
    totalPages: 2,
    items: users.slice(0, 2),
  });
  assert.deepEqual(paginateUsers(users, 5, 2), {
    currentPage: 2,
    startIndex: 2,
    totalPages: 2,
    items: users.slice(2),
  });
  assert.deepEqual(paginateUsers([], 1, 5), {
    currentPage: 1,
    startIndex: 0,
    totalPages: 1,
    items: [],
  });
});

test("creates a trimmed pending invitation with the next available identifier", () => {
  assert.deepEqual(
    createInvitedUser(users, {
      name: "  Grace Akello  ",
      email: "  grace@example.com ",
      role: "Finance Officer",
      organization: "GreenHill Primary",
    }),
    {
      user: {
        id: 5,
        name: "Grace Akello",
        email: "grace@example.com",
        role: "Finance Officer",
        organization: "GreenHill Primary",
        lastActive: "Invitation sent",
        status: "Pending",
      },
      error: "",
    },
  );
});

test("rejects an existing email regardless of case or surrounding whitespace", () => {
  assert.deepEqual(
    createInvitedUser(users, {
      name: "Duplicate User",
      email: " SARAH.NAMUSOKE@GREENHILL.AC.UG ",
      role: "Requester",
      organization: "GreenHill Head Office",
    }),
    {
      user: null,
      error: "A user with this email already exists.",
    },
  );
});

test("changes only the selected user's status without mutating the source", () => {
  const updated = changeUserStatus(users, 3, "Active");

  assert.equal(updated[2].status, "Active");
  assert.equal(users[2].status, "Pending");
  assert.equal(updated[0], users[0]);
  assert.deepEqual(changeUserStatus(users, 99, "Suspended"), users);
});

test("exports the selected users as correctly escaped CSV", () => {
  assert.equal(
    buildUsersCsv([
      {
        ...users[0],
        name: 'Sarah "Sally" Namusoke',
        organization: "GreenHill, Head Office",
      },
    ]),
    [
      '"Name","Email","Role","Organization","Last Active","Status"',
      '"Sarah ""Sally"" Namusoke","sarah.namusoke@greenhill.ac.ug","System Administrator","GreenHill, Head Office","2 minutes ago","Active"',
    ].join("\r\n"),
  );
});
