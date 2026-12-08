export interface User {
  id: string;
  initials: string;
  name: string;
  role: string;
  email: string;
  status: 'Active' | 'Pending' | 'Inactive';
  time: string;
  color: 'green' | 'yellow' | 'purple';
}

export interface Role {
  id: string;
  name: string;
}

export interface Department {
  id: string;
  code?: string;
  name: string;
  description: string;
  headId: string;
  headName: string;
  campus: string;
  status: 'Active' | 'Inactive';
}

export interface CostCenter {
  id: string;
  name: string;
  code: string;
  departmentId: string;
  departmentName: string;
  campus: string;
  description?: string;
  ownerId: string;
  ownerName: string;
  status: 'Active' | 'Inactive';
  createdByName?: string;
  createdAt?: string;
  updatedAt?: string;
}
export interface ActivityRecord {
  id: string;
  date: string;
  performedBy: string;
  action: string;
  module: string;
  details: string;
  status: string;
}
export interface DashboardData {
  stats: {
    totalUsers: number;
    activeUsers: number;
    pendingActivation: number;
    inactiveUsers: number;
    configuredRoles: number;
  };
  users: User[];
  roles: Role[];
  activity: {
    total: number;
    changePercent: number | null;
    points: { label: string; value: number; date?: string }[];
    records: ActivityRecord[];
  };
  configuration: {
    id: string;
    label: string;
    value: string;
    status: 'success' | 'warning' | 'inactive';
  }[];
  notifications: { id: string; message: string }[];
  workspaces: { id: string; name: string }[];
  currentWorkspaceId: string;
  profile: { name: string; initials: string; allowedPages?: string[] };
}

export type Navigate = (page: string) => void;

export type {
  LineKind,
  RequestKind,
  RequisitionItem,
  RequisitionPayload,
  RequisitionValidationIssue,
} from '../utils/requisitionFormUtils.ts';
