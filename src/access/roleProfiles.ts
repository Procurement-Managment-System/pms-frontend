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
const personalPages = ['Notifications', 'Personal settings'];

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
      'Contracts',
      'Technical specifications',
      'Help & Support',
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
      'Notifications',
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

/** The workspace the backend names for a Board member invited to particular requests. */
export const INVITED_BOARD_WORKSPACE = 'board-invited';

const invitedBoardProfile: AccessProfile = {
  ...roleProfiles['board-member'],
  pages: ['Board approvals'],
  capabilities: [],
};

/**
 * The profiles of the workspaces the backend assigns (`workspaces` in the session).
 *
 * The backend works them out from the person's permissions, in the order they are
 * offered: the first is where the person lands. Unknown ids are ignored.
 */
export function workspaceProfiles(workspaces: readonly string[] | null | undefined): AccessProfile[] {
  const profiles = new Map<string, AccessProfile>();
  for (const workspace of workspaces ?? []) {
    const profile = workspace === INVITED_BOARD_WORKSPACE
      ? invitedBoardProfile
      : roleProfiles[workspace as PreviewRoleId];
    if (profile && !profiles.has(workspace)) profiles.set(workspace, profile);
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
