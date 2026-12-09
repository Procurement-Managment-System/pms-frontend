import { type ReactElement } from 'react';
import { BoardInvitationPage, EvaluationCommitteeMemberPage, ExternalApprovalReviewPage, SupplierOnboarding, SupplierSolicitationPage } from './publicScreens.ts';

/**
 * Links people open without signing in. Each must keep working exactly as before
 * (tested in e2e/addresses.spec.ts). Checked in this order, before the session check.
 */
export function publicScreenFor(
  location: Pick<Location, 'pathname' | 'search'>,
): ReactElement | null {
  const params = new URLSearchParams(location.search);
  if (params.has('supplierOnboarding')) return <SupplierOnboarding />;

  const supplierInvitationToken = params.get('supplierInvitation');
  if (supplierInvitationToken) return <SupplierSolicitationPage token={supplierInvitationToken} />;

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
