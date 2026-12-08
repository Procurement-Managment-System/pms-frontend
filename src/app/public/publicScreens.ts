import { lazy } from 'react';

export const BoardInvitationPage = lazy(() => import('../../pages/BoardInvitationPage.tsx').then(({ BoardInvitationPage }) => ({ default: BoardInvitationPage })));

export const EvaluationCommitteeMemberPage = lazy(() => import('../../pages/EvaluationCommitteePages.tsx').then(({ EvaluationCommitteeMemberPage }) => ({ default: EvaluationCommitteeMemberPage })));

export const ExternalApprovalReviewPage = lazy(() => import('../../pages/ExternalApprovalsPage.tsx').then(({ ExternalApprovalReviewPage }) => ({ default: ExternalApprovalReviewPage })));

export const SupplierOnboarding = lazy(() => import('../../pages/SupplierOnboardingPage.tsx').then(({ SupplierOnboarding }) => ({ default: SupplierOnboarding })));

export const SupplierSolicitationPage = lazy(() => import('../../pages/SupplierSolicitationPage.tsx').then(({ SupplierSolicitationPage }) => ({ default: SupplierSolicitationPage })));
