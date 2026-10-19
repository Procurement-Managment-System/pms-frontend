import type { DashboardData } from '../../../types';

type Validator = (value: unknown) => boolean;
const text: Validator = (value) => typeof value === 'string';
const number: Validator = (value) => typeof value === 'number' && Number.isFinite(value);
const count: Validator = (value) =>
  number(value) && (value as number) >= 0 && Number.isInteger(value);
const oneOf =
  (...values: string[]): Validator =>
  (value) =>
    typeof value === 'string' && values.includes(value);
const list =
  (item: Validator): Validator =>
  (value) =>
    Array.isArray(value) && value.every(item);
const object =
  (fields: Record<string, Validator>): Validator =>
  (value) =>
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    Object.entries(fields).every(([key, validate]) =>
      validate((value as Record<string, unknown>)[key]),
    );

const dashboardSchema = object({
  stats: object({
    totalUsers: count,
    activeUsers: count,
    pendingActivation: count,
    inactiveUsers: count,
    configuredRoles: count,
  }),
  users: list(
    object({
      id: text,
      initials: text,
      name: text,
      role: text,
      email: text,
      status: oneOf('Active', 'Pending', 'Inactive'),
      time: text,
      color: oneOf('green', 'yellow', 'purple'),
    }),
  ),
  roles: list(object({ id: text, name: text })),
  activity: object({
    total: count,
    changePercent: (value) => value === null || number(value),
    points: list(
      object({
        label: text,
        value: count,
        date: (value) => value === undefined || text(value),
      }),
    ),
    records: list(
      object({
        id: text,
        date: text,
        performedBy: text,
        action: text,
        module: text,
        details: text,
        status: text,
      }),
    ),
  }),
  configuration: list(
    object({ id: text, label: text, value: text, status: oneOf('success', 'warning', 'inactive') }),
  ),
  notifications: list(object({ id: text, message: text })),
  workspaces: list(object({ id: text, name: text })),
  currentWorkspaceId: text,
  profile: object({
    name: text,
    initials: text,
    allowedPages: (value) => value === undefined || list(text)(value),
  }),
});

// TypeScript cannot validate network responses. Check the contract before rendering.
export function parseDashboard(value: unknown): DashboardData {
  if (!dashboardSchema(value))
    throw new Error('The data service returned an incompatible dashboard response.');
  return value as DashboardData;
}
