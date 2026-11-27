export function supplierInvitationAccess(roles: readonly string[]): 'read' | 'write' | null {
  const names = new Set(roles.map((role) => role.trim().toLowerCase()));
  if (names.has('supplier') || names.has('store manager')) return null;
  if (names.has('auditor') || names.has('internal auditor')) return 'read';
  return ['procurement', 'procurement officer', 'procurement manager',
    'system administrator', 'system admin', 'administrator', 'admin'].some((role) => names.has(role))
    ? 'write' : null;
}
