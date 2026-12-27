/**
 * PMS permission codes, as the backend sends them in the session (`permissions`).
 * Mirrors `pms-backend/shared_auth/authorization.py`. Screens decide what a person
 * may do from these codes, never from role names.
 */
export const PMS_PERMISSIONS = {
  requestCreate: 'pms.request.create',
  review: 'pms.requisition.review',
  approve: 'pms.requisition.approve',
  systemAdmin: 'pms.system.admin',
  financeAccess: 'pms.finance.access',
  financeReview: 'pms.finance.review',
  procurementManage: 'pms.procurement.manage',
  procurementOfficer: 'pms.procurement.officer',
  cfoApprove: 'pms.cfo.approve',
  contractManage: 'pms.contract.manage',
  storeManage: 'pms.store.manage',
  auditRead: 'pms.audit.read',
  budgetHold: 'pms.budget.hold',
  shopsBudget: 'pms.shops.budget',
  departmentHead: 'pms.department.head',
  boardReview: 'pms.board.review',
  boardInvited: 'pms.board.invited',
} as const;

export type PmsPermission = (typeof PMS_PERMISSIONS)[keyof typeof PMS_PERMISSIONS];

export interface PermissionHolder {
  permissions?: readonly string[];
}

export function hasPermission(holder: PermissionHolder | null | undefined, permission: PmsPermission): boolean {
  return Boolean(holder?.permissions?.includes(permission));
}

export function hasAnyPermission(
  holder: PermissionHolder | null | undefined,
  ...permissions: PmsPermission[]
): boolean {
  return permissions.some((permission) => hasPermission(holder, permission));
}
