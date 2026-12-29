import { type ReactElement } from 'react';
import { BoardInvitationPage, EvaluationCommitteeMemberPage, ExternalApprovalReviewPage, SupplierOnboarding } from './publicScreens.ts';

/**
 * Links people can open without signing in. Supplier invitations are handled by the sign-in flow
 * in App so suppliers can access them from their dashboard after authentication.
 */
export function publicScreenFor(
  location: Pick<Location, 'pathname' | 'search'>,
): ReactElement | null {
  const params = new URLSearchParams(location.search);
  if (params.has('supplierOnboarding')) return <SupplierOnboarding />;

  const externalApprovalToken = location.pathname.match(/^\/external-approval\/([^/]+)\/?$/)?.[1];
  if (externalApprovalToken) {
    return <ExternalApprovalReviewPage token={decodeURIComponent(externalApprovalToken)} />;
  }

  const committeeEvaluationToken = location.pathname.match(
    /^\/committee-evaluation\/([^/]+)\/?$/,
  )?.[1];
  if (committeeEvaluationToken) {
    return <EvaluationCommitteeMemberPage token={decodeURIComponent(committeeEvaluationToken)} />;
  }

  const boardInvitationToken = location.pathname.match(/^\/board-invitation\/([^/]+)\/?$/)?.[1];
  if (boardInvitationToken) return <BoardInvitationPage token={decodeURIComponent(boardInvitationToken)} />;

  return null;
}
