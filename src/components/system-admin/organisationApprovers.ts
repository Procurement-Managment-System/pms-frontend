/** Someone who approves for a school or shop, as GreenHill Auth decides it. */
export type OrganisationApprover = { id: number; name: string; email?: string };

/** Short summary of approver names for a table cell. */
export function approverSummary(approvers?: OrganisationApprover[] | null) {
  if (!approvers?.length) return 'None linked';
  const [first, ...rest] = approvers;
  return rest.length ? `${first.name} +${rest.length}` : first.name;
}
