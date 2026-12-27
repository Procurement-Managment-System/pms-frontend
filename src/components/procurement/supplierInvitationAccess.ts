import { hasPermission, PMS_PERMISSIONS, type PermissionHolder } from '../../access/permissions.ts';

/** Procurement manages supplier invitations; auditors may read them. */
export function supplierInvitationAccess(user: PermissionHolder | null | undefined): 'read' | 'write' | null {
  if (hasPermission(user, PMS_PERMISSIONS.auditRead)) return 'read';
  return hasPermission(user, PMS_PERMISSIONS.procurementManage) ? 'write' : null;
}
