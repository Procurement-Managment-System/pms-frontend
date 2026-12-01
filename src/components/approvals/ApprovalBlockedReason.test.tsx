import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { approvalBlockedReason } from '../../lib/approvals/approvalBlockedReason.ts';
import { ApprovalBlockedNote } from './ApprovalBlockedReason.tsx';

const reasons = [
  'You submitted this request, so you cannot approve it (segregation of duties).',
  'You already acted on this request at another approval stage, so you cannot approve it (segregation of duties).',
  'The request total of UGX 50.00 is above your approval limit of UGX 40.00.',
  'This request is not at your approval stage.',
];

describe('approval blocked reason', () => {
  it.each(reasons)('shows "%s" while Approve is disabled', (reason) => {
    expect(approvalBlockedReason({ approval_blocked_reason: reason }, true)).toBe(reason);
  });

  it('shows nothing when Approve is available, the reason is null or blank, or there is no record', () => {
    expect(approvalBlockedReason({ approval_blocked_reason: reasons[0] }, false)).toBeNull();
    expect(approvalBlockedReason({ approval_blocked_reason: null }, true)).toBeNull();
    expect(approvalBlockedReason({ approval_blocked_reason: '  ' }, true)).toBeNull();
    expect(approvalBlockedReason({}, true)).toBeNull();
    expect(approvalBlockedReason(null, true)).toBeNull();
  });

  it('renders the reason with the id the button points to, and nothing without a reason', () => {
    const { rerender, container } = render(<ApprovalBlockedNote id="approve-reason" reason={reasons[3]} />);
    expect(screen.getByText(reasons[3])).toHaveAttribute('id', 'approve-reason');
    rerender(<ApprovalBlockedNote id="approve-reason" reason={null} />);
    expect(container).toBeEmptyDOMElement();
  });
});
