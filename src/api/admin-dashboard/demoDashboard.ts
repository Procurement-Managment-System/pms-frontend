import { demoDashboard } from '../../data/admin-dashboard/demoDashboard.ts';

// Keep demo changes in memory and scoped to each workspace; refresh resets them.
const workspaces = new Map<string, typeof demoDashboard>();
function getWorkspace(id: string) {
  const workspaceId = id || demoDashboard.currentWorkspaceId;
  if (!demoDashboard.workspaces.some((workspace) => workspace.id === workspaceId))
    throw new Error('Workspace not found.');
  if (!workspaces.has(workspaceId))
    workspaces.set(workspaceId, {
      ...structuredClone(demoDashboard),
      currentWorkspaceId: workspaceId,
    });
  return workspaces.get(workspaceId)!;
}

export const demoDashboardApi = {
  async load(days: number, workspaceId: string, signal: AbortSignal) {
    signal.throwIfAborted();
    const data = structuredClone(getWorkspace(workspaceId));
    const values = days === 7 ? [1, 2, 1, 3, 2, 1, 2] : [2, 3, 2, 4, 3, 5, 4, 2, 4, 4, 5, 4];
    const today = new Date();
    data.activity.points = values.map((value, index) => {
      const date = new Date(today);
      date.setUTCDate(
        date.getUTCDate() -
          Math.round(((values.length - index - 1) / (values.length - 1)) * (days - 1)),
      );
      return {
        date: date.toLocaleDateString('en-CA', { timeZone: 'Africa/Kampala' }),
        label: date.toLocaleDateString('en-GB', {
          timeZone: 'Africa/Kampala',
          day: '2-digit',
          month: 'short',
        }),
        value: days === 90 ? value * 3 : value,
      };
    });
    data.activity.total = data.activity.points.reduce((total, point) => total + point.value, 0);
    return data;
  },
  async assignRole(userId: string, roleId: string, workspaceId: string) {
    const data = getWorkspace(workspaceId);
    const user = data.users.find((user) => user.id === userId);
    const role = data.roles.find((role) => role.id === roleId);
    if (!user || !role) throw new Error('Select a valid user and role.');
    user.role = role.name;
    user.time = 'Just now';
    data.activity.records.unshift({
      id: crypto.randomUUID(),
      date: new Date().toLocaleDateString('en-GB', {
        timeZone: 'Africa/Kampala',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }),
      performedBy: data.profile.name,
      action: 'Role assigned',
      module: 'Users & Permissions',
      details: `${user.name} — ${role.name}`,
      status: 'Completed',
    });
  },
};
