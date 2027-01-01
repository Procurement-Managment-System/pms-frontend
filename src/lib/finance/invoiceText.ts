import type { FinanceInvoice } from '../../api/finance/invoices.ts';

export const invoiceStatus = { RECORDED: 'Recorded', VERIFIED: 'Verified', REJECTED: 'Rejected', ON_HOLD: 'On hold' };

/** One line on whether the invoice agrees with what was ordered and received. */
export function invoiceMatchSummary(invoice: FinanceInvoice) {
  if (invoice.contract) {
    return invoice.match_status === 'MATCHED' ? 'The invoice matches the milestones confirmed as delivered.'
      : invoice.match_status === 'MISMATCH' ? 'The invoice does not match the confirmed milestones.' : 'Match not checked.';
  }
  return invoice.match_status === 'MATCHED' ? 'The invoice matches the order and receipts.'
    : invoice.match_status === 'MISMATCH' ? 'The invoice does not match the order or receipts.' : 'Match not checked.';
}
