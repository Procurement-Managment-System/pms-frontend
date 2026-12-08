import { lazy, type ReactElement } from 'react';

const BoardInvitationPage = lazy(() => import('../../pages/BoardInvitationPage.tsx').then(({ BoardInvitationPage }) => ({ default: BoardInvitationPage })));
const EvaluationCommitteeMemberPage = lazy(() => import('../../pages/EvaluationCommitteePages.tsx').then(({ EvaluationCommitteeMemberPage }) => ({ default: EvaluationCommitteeMemberPage })));
const ExternalApprovalReviewPage = lazy(() => import('../../pages/ExternalApprovalsPage.tsx').then(({ ExternalApprovalReviewPage }) => ({ default: ExternalApprovalReviewPage })));
const SupplierOnboarding = lazy(() => import('../../pages/SupplierOnboardingPage.tsx').then(({ SupplierOnboarding }) => ({ default: SupplierOnboarding })));
const SupplierSolicitationPage = lazy(() => import('../../pages/SupplierSolicitationPage.tsx').then(({ SupplierSolicitationPage }) => ({ default: SupplierSolicitationPage })));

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
