import { createContext, useContext, type ReactNode } from 'react';

export const ReviewerPreviewContext = createContext<ReactNode>(null);

export function useReviewerPreviewControl() {
  return useContext(ReviewerPreviewContext);
}
