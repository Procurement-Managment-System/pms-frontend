import type { SupplierInvitation } from '../../api/supplierInvitations.ts';

export function rfqInviteeState(invitation: SupplierInvitation): string {
  switch (invitation.status) {
    case 'PENDING': return 'Waiting for registration';
    case 'EXPIRED': return 'Expired';
    case 'REVOKED': return 'Revoked';
    case 'REGISTERED':
      if (invitation.registered_supplier_status === 'ACTIVE') {
        if (invitation.rfq_invitation_status === 'SENT') return 'Approved and invited';
        if (invitation.rfq_invitation_status === 'FAILED') return 'Approved, email not sent';
        if (invitation.rfq_invitation_status === 'PENDING') return 'Approved, invitation pending';
        return 'Approved, RFQ invitation not sent';
      }
      if (invitation.registered_supplier_status === 'REJECTED') return 'Registration rejected';
      if (invitation.registered_supplier_status === 'PENDING') return 'Registered and waiting for approval';
      return 'Registered';
  }
}
