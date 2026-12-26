import {
  auditorNavigation,
  boardNavigation,
  executiveNavigation,
  contractOfficerWorkspaceSections,
  budgetHolderNavigation,
  budgetHolderBudgetSections,
  financeNavigation,
  navigation,
  procurementOfficerNavigation,
  requestNavigation,
  storeManagerNavigation,
} from '../config/navigation.ts';

export type PreviewRoleId =
  | 'system-admin'
  | 'general-user'
  | 'reviewer'
  | 'budget-holder'
  | 'finance'
  | 'procurement-officer'
  | 'supplier'
  | 'contract-officer'
  | 'cfo'
  | 'store-manager'
  | 'board-member'
  | 'internal-auditor';

export type AccessCapability =
  | 'manageUsers'
  | 'manageOrganisation'
  | 'manageProcurement'
  | 'manageWorkflow'
  | 'viewReports'
  | 'createRequisition'
  | 'reviewRequests'
  | 'approveRequests'
  | 'manageDeliveries'
  | 'manageContracts';

export interface AccessProfile {
  id: PreviewRoleId;
  label: string;
  screenStatus: 'ready' | 'coming-soon';
  /** Pages this role can open in the frontend. */
  pages: readonly string[];
  landingPage: string;
  capabilities: readonly AccessCapability[];
}

const adminPages = navigation.map((item) => item.label);
const requestPages = requestNavigation.map((item) =>
  item.label === 'Drafts' ? 'My Drafts' : item.label,
);
const personalPages = ['Notifications', 'Help & Support'];

export const roleProfiles: Record<PreviewRoleId, AccessProfile> = {
  'system-admin': {
    id: 'system-admin',
    label: 'System Administrator',
    screenStatus: 'ready',
    pages: ['Dashboard', ...adminPages, 'Users & Permissions', ...requestPages, ...personalPages],
    landingPage: 'Dashboard',
    capabilities: [
      'manageUsers',
      'manageOrganisation',
      'manageProcurement',
      'manageWorkflow',
      'viewReports',
      'createRequisition',
      'reviewRequests',
      'manageDeliveries',
    ],
  },
  'general-user': {
    id: 'general-user',
    label: 'General User',
    screenStatus: 'ready',
    pages: ['Dashboard', ...requestPages, ...personalPages],
    landingPage: 'Dashboard',
    capabilities: ['createRequisition'],
  },
  reviewer: {
    id: 'reviewer',
    label: 'Reviewer',
    screenStatus: 'ready',
    pages: [
      'Dashboard',
      'Purchase Requests',
      'Create Requisition',
      'My Requests',
      'Item Categorization',
      'My Drafts',
      'Reports',
      'Technical specifications',
      ...personalPages,
    ],
    landingPage: 'Reviewer Workspace',
    capabilities: ['createRequisition', 'reviewRequests', 'approveRequests', 'viewReports'],
  },
  'budget-holder': {
    id: 'budget-holder',
    label: 'Approver',
    screenStatus: 'ready',
    pages: [
      'Dashboard',
      'Create Requisition',
      ...budgetHolderNavigation.map((item) => item.label),
      ...budgetHolderBudgetSections.map((item) => item.label),
      'Configuration approvals',
      ...requestPages,
      'My Drafts',
      ...personalPages,
    ],
    landingPage: 'Dashboard',
    capabilities: ['createRequisition', 'reviewRequests', 'approveRequests'],
  },
  finance: {
    id: 'finance',
    label: 'Finance',
    screenStatus: 'ready',
    pages: [
      ...financeNavigation.map((item) => item.label),
      'Create Requisition',
      ...requestPages,
      ...personalPages,
    ],
    landingPage: 'Finance Dashboard',
    capabilities: ['createRequisition', 'approveRequests'],
  },
  'procurement-officer': {
    id: 'procurement-officer',
    label: 'Procurement Officer',
    screenStatus: 'ready',
    pages: [
      ...procurementOfficerNavigation.map((item) => item.label),
      'Create Purchase Order',
      'Create Contract',
      'Purchase Order Tracking',
      'Item Categorization',
      'Supplier Quotations',
      'Supplier Evaluation',
      'Requests',
      'My Drafts',
      ...personalPages,
    ],
    landingPage: 'Dashboard',
    capabilities: ['createRequisition'],
  },
  supplier: {
    id: 'supplier',
    label: 'Supplier',
    screenStatus: 'ready',
    pages: [
      'Dashboard',
      'Opportunities / RFQs',
      'My Quotations',
      'Messages',
      'Company Profile',
      'Supporting Documents',
      'Contracts / Awards',
      'Purchase Orders',
      'Deliveries',
      'Supplier Requisition Details',
      ...personalPages,
    ],
    landingPage: 'Dashboard',
    capabilities: [],
  },
  cfo: {
    id: 'cfo',
    label: 'Chief Financial Officer',
    screenStatus: 'ready',
    pages: [
      ...executiveNavigation.map((item) => item.label),
      'Approval queue',
      'School approvals',
      'Configuration approvals',
      'Supplier awards',
      'Purchase orders',
      'Reports',
      'Create Requisition',
      ...personalPages,
      'My Drafts',
      'Item Categorization',
    ],
    landingPage: 'Executive Dashboard',
    capabilities: ['createRequisition', 'approveRequests'],
  },
  'contract-officer': {
    id: 'contract-officer',
    label: 'Contract Officer',
    screenStatus: 'ready',
    pages: [
      ...contractOfficerWorkspaceSections.map((item) => item.label),
      ...requestPages,
      ...personalPages,
      'Create Requisition',
    ],
    landingPage: 'Contract Overview',
    capabilities: ['manageContracts', 'createRequisition'],
  },
  'store-manager': {
    id: 'store-manager',
    label: 'Store Manager',
    screenStatus: 'ready',
    pages: [
      ...storeManagerNavigation.map((item) => item.label),
      'Create Requisition',
      ...requestPages,
      ...personalPages,
    ],
    landingPage: 'Dashboard',
    capabilities: ['createRequisition'],
  },
  'board-member': {
    id: 'board-member',
    label: 'Board Member',
    screenStatus: 'ready',
    // Board-relevant information only: no requisition creation or routine transaction editing.
    pages: [...boardNavigation.map((item) => item.label), ...personalPages],
    landingPage: 'Board approvals',
    capabilities: ['viewReports'],
  },
  'internal-auditor': {
    id: 'internal-auditor',
    label: 'Internal Auditor',
    screenStatus: 'ready',
    // Read-only access to operational records. Auditors document findings but never edit
    // transactions or approve procurement actions: no create, review or approve capability.
    pages: [...auditorNavigation.map((item) => item.label), ...personalPages],
    landingPage: 'Audit activity',
    capabilities: ['viewReports'],
  },
};

export const roleProfileOptions: AccessProfile[] = [
  roleProfiles['system-admin'],
  roleProfiles['general-user'],
  roleProfiles.reviewer,
  roleProfiles['budget-holder'],
  roleProfiles.finance,
  roleProfiles['procurement-officer'],
  roleProfiles.supplier,
  roleProfiles.cfo,
  roleProfiles['store-manager'],
  roleProfiles['contract-officer'],
  roleProfiles['board-member'],
  roleProfiles['internal-auditor'],
];

/** Resolve backend role names through the same registry used by the preview switcher. */
export function accessProfileForRoles(roles: readonly string[]): AccessProfile | null {
  const names = new Set(roles.map((role) => role.trim().toLowerCase()));
  // Django denies internal access when either of these exact groups is present.
  if (names.has('supplier')) return roleProfiles.supplier;
  if (names.has('store manager')) return roleProfiles['store-manager'];
  if (names.has('board member (invited)'))
    return { ...roleProfiles['board-member'], pages: ['Board approvals'], capabilities: [] };

  if (
    ['system administrator', 'system admin', 'administrator', 'admin'].some((name) =>
      names.has(name),
    )
  )
    return roleProfiles['system-admin'];
  if (names.has('approver') || names.has('budget holder')) return roleProfiles['budget-holder'];
  if (names.has('reviewer'))
    return roleProfiles.reviewer;
  const generalUser = ['general user', 'general-user', 'requester', 'staff'].some((name) => names.has(name));
  const procurement = ['procurement officer', 'procurement manager', 'procurement'].some((name) => names.has(name));
  if (generalUser && !procurement) return roleProfiles['general-user'];
  if (
    ['department head', 'department_head', 'department-head', 'hod', 'head of department'].some(
      (name) => names.has(name),
    )
  )
    return roleProfiles.reviewer;
  if (['budget holder', 'budget_holder', 'budget-holder', 'approver'].some((name) => names.has(name)))
    return roleProfiles['budget-holder'];
  if (procurement) return roleProfiles['procurement-officer'];
  if (['supplier', 'supplier user', 'vendor'].some((name) => names.has(name)))
    return roleProfiles.supplier;
  if (['contract officer', 'contracts officer', 'contract manager'].some((name) => names.has(name)))
    return roleProfiles['contract-officer'];
  if (['cfo', 'chief financial officer', 'executive'].some((name) => names.has(name)))
    return roleProfiles.cfo;
  if (['finance', 'finance officer'].some((name) => names.has(name))) return roleProfiles.finance;
  if (['store manager', 'storekeeper', 'stores officer'].some((name) => names.has(name)))
    return roleProfiles['store-manager'];
  // Read-only roles are checked last, so an account that also holds another role keeps that
  // role's workspace.
  if (
    ['internal auditor', 'internal-auditor', 'internal_auditor', 'auditor', 'internal audit'].some(
      (name) => names.has(name),
    )
  )
    return roleProfiles['internal-auditor'];
  if (
    // "Board member (invited)": someone the CFO invited to review specific requests.
    ['board member', 'board members', 'board-member', 'board_member', 'board', 'board member (invited)'].some((name) =>
      names.has(name),
    )
  )
    return roleProfiles['board-member'];
  return null;
}

export function assignedWorkspaceProfiles(roles: readonly string[]): AccessProfile[] {
  const resolved = accessProfileForRoles(roles);
  if (roles.some(role => role.trim().toLowerCase() === 'board member (invited)')) {
    return resolved ? [resolved] : [];
  }
  // Supplier and Store Manager are restrictive profiles; they must not gain
  // another workspace from any additional group on the account.
  if (!resolved || resolved.id === 'supplier' || resolved.id === 'store-manager') {
    return resolved ? [resolved] : [];
  }

  const genericRoles = new Set(['general user', 'general-user', 'requester', 'staff']);
  const specificRoles = roles.filter((role) => !genericRoles.has(role.trim().toLowerCase()));
  // PMS also grants General User for request creation. Where a specific
  // workspace already exposes owner-scoped requester pages, do not duplicate
  // it as a separate switchable workspace. Keep distinct roles and the fallback
  // while Finance/CFO personal request routing remains separately tracked.
  const preferred = accessProfileForRoles(specificRoles) ?? resolved;
  const profiles = new Map<AccessProfile['id'], AccessProfile>([[preferred.id, preferred]]);
  const includesPersonalRequests = ['system-admin', 'reviewer', 'budget-holder', 'procurement-officer', 'contract-officer'].includes(preferred.id);
  for (const role of roles) {
    const profile = accessProfileForRoles([role]);
    if (profile?.id === 'general-user' && includesPersonalRequests) continue;
    if (profile && !profiles.has(profile.id)) profiles.set(profile.id, profile);
  }
  return [...profiles.values()];
}

export function can(profile: AccessProfile, capability: AccessCapability): boolean {
  return profile.capabilities.includes(capability);
}

/** Legacy function name retained for callers; these three personas share the original frame. */
export function usesNonApproverLayout(profile: Pick<AccessProfile, 'id'>): boolean {
  return ['system-admin', 'general-user', 'supplier'].includes(profile.id);
}
