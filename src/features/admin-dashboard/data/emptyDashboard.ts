import type { DashboardData } from '../../../types';

// An empty screen scaffold, never a substitute for loaded database records.
export const emptyDashboard: DashboardData = {
  stats: {
    totalUsers: 0,
    activeUsers: 0,
    pendingActivation: 0,
    inactiveUsers: 0,
    configuredRoles: 0,
  },
  users: [],
  roles: [],
  activity: { total: 0, changePercent: null, points: [], records: [] },
  configuration: [],
  notifications: [],
  workspaces: [],
  currentWorkspaceId: '',
  profile: { name: 'PMS workspace', initials: 'PW' },
};
