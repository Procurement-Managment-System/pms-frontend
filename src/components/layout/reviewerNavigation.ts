import { createContext, useContext } from 'react';
import type { ReviewerNavPage } from './ReviewerSidebar.tsx';

/**
 * How a Reviewer sidebar destination opens. The workspace provides it once, so pages no
 * longer translate sidebar clicks into their own callbacks.
 */
export const ReviewerNavigationContext = createContext<
  ((page: ReviewerNavPage) => void) | null
>(null);

export function useReviewerNavigation() {
  return useContext(ReviewerNavigationContext);
}

/** What the shared top bar needs from the Reviewer workspace. */
export interface ReviewerTopBarActions {
  /** Opens a page by its access-profile name, as the top bar's search and menus do. */
  openPage: (page: string) => void;
  openRequest: (id: number) => void;
  openApprovalRequest: (id: number) => void;
  checkoutCart: () => void;
}

export const ReviewerTopBarContext = createContext<ReviewerTopBarActions | null>(null);

export function useReviewerTopBar() {
  return useContext(ReviewerTopBarContext);
}
